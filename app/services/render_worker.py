"""One subprocess and one fresh browser per export; launch policy comes only from server configuration.

With a configured Chromium on macOS or Linux, this speaks to the browser directly over a private pipe,
which avoids starting Playwright's own helper program for every download. Elsewhere Playwright is used.
Both ways: page JavaScript is off, every network request is refused, and the browser ends with the job.
"""
import base64
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

PAGINATOR = Path(__file__).resolve().parents[1] / 'static/js/repaired-paginator.js'
STEP_SECONDS = 20
# Older Linux Chromium has a lighter headless mode that starts and prints about a second sooner.
# Newer versions refuse it and close at once, so the standard mode follows.
HEADLESS = ('--headless=old', '--headless') if sys.platform == 'linux' else ('--headless',)
FLAGS = ('--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--no-startup-window',
         '--disable-background-networking', '--disable-breakpad', '--disable-client-side-phishing-detection',
         '--disable-component-extensions-with-background-pages', '--disable-component-update', '--disable-default-apps',
         '--disable-extensions', '--disable-sync', '--force-color-profile=srgb', '--hide-scrollbars',
         '--metrics-recording-only', '--mute-audio', '--password-store=basic', '--use-mock-keychain',
         '--host-resolver-rules=MAP * ~NOTFOUND')
# Pictures are inside the document and ready once it has loaded; fonts start loading when first laid out.
READY = '(async () => { document.body.getBoundingClientRect(); await document.fonts.ready; })()'


def launch_options(job):
    # Missing/invalid values retain Chromium's sandbox. Never retry without it.
    return dict(headless=True, executable_path=job.get('executable'),
                chromium_sandbox=job.get('sandbox') is not False)


class Browser:
    """The few DevTools commands an export needs, as null-separated JSON over two pipes."""

    def __init__(self, options, profile, headless):
        import fcntl
        ends = []
        for end in (*os.pipe(), *os.pipe()):
            ends.append(fcntl.fcntl(end, fcntl.F_DUPFD_CLOEXEC, 10))  # Clear of 3 and 4, which Chromium expects.
            os.close(end)
        for_browser, self.out, self.into, from_browser = ends

        def connect():
            os.dup2(for_browser, 3)
            os.dup2(from_browser, 4)
        command = [options['executable_path'], headless, *FLAGS, f'--user-data-dir={profile}']
        if not os.environ.get('BIODATA_IN_MEMORY'):
            command.append('--disable-dev-shm-usage')
        if not options['chromium_sandbox']:
            command.append('--no-sandbox')
        try:
            self.process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                            preexec_fn=connect, pass_fds=(3, 4))
        except FileNotFoundError:
            raise SystemExit("Executable doesn't exist") from None
        os.close(for_browser)
        os.close(from_browser)
        self.buffer, self.replies, self.count, self.session = bytearray(), {}, 0, None

    def send(self, method, **params):
        self.count += 1
        message = dict(id=self.count, method=method, params=params)
        if self.session:
            message['sessionId'] = self.session
        data = memoryview(json.dumps(message).encode() + b'\0')
        while data:
            data = data[os.write(self.out, data):]
        return self.count

    def result(self, number):
        while number not in self.replies:
            chunk = os.read(self.into, 1 << 20)
            if not chunk:
                raise SystemExit('The browser closed early')
            start = len(self.buffer)
            self.buffer += chunk
            while (end := self.buffer.find(b'\0', start)) >= 0:
                message = json.loads(self.buffer[:end])
                del self.buffer[:end + 1]
                start = 0
                if 'id' in message:
                    self.replies[message['id']] = message
                elif message['method'] == 'Fetch.requestPaused':
                    self.send('Fetch.failRequest', requestId=message['params']['requestId'], errorReason='BlockedByClient')
                elif message['method'] in ('Inspector.targetCrashed', 'Target.detachedFromTarget'):
                    raise SystemExit('The page crashed')  # Otherwise we would wait for it until the time limit.
        reply = self.replies.pop(number)
        if 'error' in reply or 'exceptionDetails' in reply['result']:
            raise SystemExit('The browser could not finish this step')  # Never print page content.
        return reply['result']

    def run(self, method, **params):
        return self.result(self.send(method, **params))

    def evaluate(self, script):
        return self.run('Runtime.evaluate', expression=script, awaitPromise=True, returnByValue=True)

    def stop(self):
        self.process.kill()
        self.process.wait()


def open_page(options):
    # The server gives each job its own temporary folder and removes it afterwards, with this profile inside.
    for headless in HEADLESS:
        browser = Browser(options, tempfile.mkdtemp(prefix='biodata-'), headless)
        try:
            return browser, browser.run('Target.createTarget', url='about:blank')['targetId']
        except (SystemExit, BrokenPipeError):
            browser.stop()
            if headless == HEADLESS[-1]:
                raise


def print_directly(html, options):
    browser, target = open_page(options)
    try:
        browser.session = browser.run('Target.attachToTarget', targetId=target, flatten=True)['sessionId']
        setup = [browser.send('Inspector.enable'),
                 browser.send('Emulation.setScriptExecutionDisabled', value=True),
                 browser.send('Fetch.enable', patterns=[{'urlPattern': '*'}]),
                 browser.send('Emulation.setDeviceMetricsOverride', width=794, height=1123, deviceScaleFactor=1, mobile=False),
                 browser.send('Emulation.setEmulatedMedia', media='print'),
                 browser.send('Page.getFrameTree')]
        frame = [browser.result(number) for number in setup][-1]['frameTree']['frame']['id']
        browser.run('Page.setDocumentContent', frameId=frame, html=html)
        deadline = time.monotonic() + STEP_SECONDS
        while browser.evaluate('document.readyState')['result']['value'] != 'complete':
            if time.monotonic() > deadline:
                raise SystemExit('The page did not finish loading')
            time.sleep(.01)
        browser.evaluate(READY)
        # The file only defines the function here; Playwright calls it by itself.
        browser.evaluate(PAGINATOR.read_text() + '\n;window.paginateDocument()')
        pdf = browser.run('Page.printToPDF', printBackground=True, preferCSSPageSize=True, generateTaggedPDF=True,
                          paperWidth=8.27, paperHeight=11.7, marginTop=0, marginBottom=0, marginLeft=0, marginRight=0)
        return base64.b64decode(pdf['data'])
    finally:
        browser.stop()


def print_with_playwright(html, options):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**options)
        try:
            context = browser.new_context(java_script_enabled=False, service_workers='block')
            context.route('**/*', lambda route: route.abort())
            page = context.new_page()
            page.set_viewport_size({'width': 794, 'height': 1123})
            page.emulate_media(media='print')
            page.set_default_timeout(STEP_SECONDS * 1000)
            page.set_content(html, wait_until='load')
            page.evaluate(READY)
            page.evaluate(PAGINATOR.read_text())
            return page.pdf(format='A4', print_background=True, prefer_css_page_size=True, tagged=True,
                            margin={'top': '0', 'right': '0', 'bottom': '0', 'left': '0'})
        finally:
            browser.close()


def main():
    job = json.load(sys.stdin)
    options = launch_options(job)
    direct = os.name == 'posix' and options['executable_path']
    sys.stdout.buffer.write((print_directly if direct else print_with_playwright)(job['html'], options))


if __name__ == '__main__':
    main()
