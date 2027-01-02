from unittest.mock import Mock
import pytest
from app.services import rendering
from app.services.render_worker import launch_options
import json
import os


def test_worker_uses_virtualenv_in_embedded_server(app, monkeypatch, tmp_path):
    interpreter = tmp_path / 'bin' / 'python'
    interpreter.parent.mkdir()
    interpreter.touch()
    monkeypatch.setattr(rendering.sys, 'prefix', str(tmp_path))
    monkeypatch.setattr(rendering.sys, 'executable', '/usr/bin/uwsgi')
    with app.app_context():
        assert rendering.worker_python() == str(interpreter)
        app.config['RENDER_PYTHON_EXECUTABLE'] = '/custom/venv/bin/python'
        assert rendering.worker_python() == '/custom/venv/bin/python'


@pytest.mark.parametrize('stderr,code', [
    (b"Executable doesn't exist at /private/path", 'browser_missing'),
    (b'No usable sandbox!', 'browser_sandbox_or_permissions'),
    (b"No module named 'playwright'", 'renderer_dependency'),
    (b'error while loading shared libraries: libX.so', 'browser_system_dependency'),
    (b'Unknown failure with private document contents', 'renderer'),
])
def test_worker_failure_is_classified_without_exposing_content(app, monkeypatch, stderr, code):
    monkeypatch.setattr(rendering, 'build_document_html', lambda doc: '<p>Private</p>')
    process = Mock(returncode=1)
    process.communicate.return_value = (b'', stderr)
    monkeypatch.setattr(rendering.subprocess, 'Popen', Mock(return_value=process))
    monkeypatch.setattr(rendering, 'end_job', Mock())
    with app.app_context(), pytest.raises(rendering.ExportError) as caught:
        rendering.export_document({}, 'pdf')
    assert caught.value.code == code
    assert 'private' not in caught.value.public_message.lower()


def test_missing_worker_is_recoverable(app, monkeypatch):
    monkeypatch.setattr(rendering, 'build_document_html', lambda doc: '')
    monkeypatch.setattr(rendering.subprocess, 'Popen', Mock(side_effect=FileNotFoundError))
    with app.app_context(), pytest.raises(rendering.ExportError) as caught:
        rendering.export_document({}, 'pdf')
    assert caught.value.code == 'renderer_worker_start'


@pytest.mark.parametrize('job,enabled', [
    ({}, True), ({'sandbox': True}, True), ({'sandbox': False}, False),
    ({'sandbox': 'false'}, True), ({'sandbox': None}, True),
])
def test_browser_sandbox_requires_explicit_boolean_opt_out(job, enabled):
    assert launch_options(job)['chromium_sandbox'] is enabled


@pytest.mark.parametrize('enabled', [True, False])
def test_sandbox_policy_comes_from_server_not_document(app, monkeypatch, enabled):
    monkeypatch.setattr(rendering, 'build_document_html', lambda doc: '<p>Sample</p>')
    process = Mock(returncode=1)
    process.communicate.return_value = (b'', b'No usable sandbox!')
    start = Mock(return_value=process)
    monkeypatch.setattr(rendering.subprocess, 'Popen', start)
    monkeypatch.setattr(rendering, 'end_job', Mock())
    with app.app_context():
        app.config['CHROMIUM_SANDBOX'] = enabled
        with pytest.raises(rendering.ExportError):
            rendering.export_document({'sandbox': not enabled}, 'pdf')
    job = json.loads(process.communicate.call_args.args[0])
    assert job['sandbox'] is enabled
    assert start.call_count == 1  # No automatic insecure fallback.


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1', reason='Real Chromium preview')
def test_preview_with_explicit_host_sandbox_opt_out(app):
    from app.models.catalog import demo_profile
    from app.models.profile import Profile
    with app.app_context():
        app.config['CHROMIUM_SANDBOX'] = False
        result = rendering.preview_document(Profile.parse(demo_profile()).document())
    assert result['pageCount'] >= 1
    assert len(result['pages']) == result['pageCount']
    assert result['pdf'].startswith('JVBER')


def _browser(app):
    from app.services.render_worker import launch_options
    return launch_options(dict(executable=app.config['CHROMIUM_EXECUTABLE'], sandbox=app.config['CHROMIUM_SANDBOX']))


def _sample_html(app, extra=''):
    from app.models.catalog import demo_profile
    from app.models.profile import Profile
    with app.test_request_context():
        html = rendering.build_document_html(Profile.parse(demo_profile()).document())
    return html.replace('</body>', extra + '</body>')


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1' or not os.getenv('CHROMIUM_EXECUTABLE'), reason='Real Chromium')
def test_direct_browser_refuses_network_and_page_scripts(app, monkeypatch, tmp_path):
    """A document can neither call out nor run its own code."""
    import threading
    from http.server import BaseHTTPRequestHandler, HTTPServer
    import pypdfium2 as pdfium
    from app.services.render_worker import print_directly
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(tmp_path))
    asked = []

    class Listener(BaseHTTPRequestHandler):
        def do_GET(self):
            asked.append(self.path)
            self.send_response(200)
            self.end_headers()

        def log_message(self, *args):
            pass
    server = HTTPServer(('127.0.0.1', 0), Listener)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f'http://127.0.0.1:{server.server_port}'
    try:
        pdf = print_directly(_sample_html(app, f'<img src="{address}/picture"><link rel="stylesheet" href="{address}/style">'
                                          f'<iframe src="{address}/frame"></iframe>'
                                          f'<script>document.body.textContent="SCRIPT RAN";fetch("{address}/script")</script>'),
                             _browser(app))
    finally:
        server.shutdown()
        server.server_close()
    assert asked == []
    with pdfium.PdfDocument(pdf) as source:
        assert 'SCRIPT RAN' not in ''.join(page.get_textpage().get_text_range() for page in source)


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1' or not os.getenv('CHROMIUM_EXECUTABLE'), reason='Real Chromium')
def test_direct_and_playwright_exports_look_the_same(app, monkeypatch, tmp_path):
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(tmp_path))
    import pypdfium2 as pdfium
    from app.services.render_worker import print_directly, print_with_playwright
    html, pictures = _sample_html(app), []
    for export in (print_directly, print_with_playwright):
        with pdfium.PdfDocument(export(html, _browser(app))) as source:
            pictures.append([page.render(scale=1).to_pil().convert('RGB').tobytes() for page in source])
    assert pictures[0] == pictures[1]


def test_missing_browser_is_named_without_content():
    import subprocess, sys
    from app.services import render_worker
    job = json.dumps(dict(html='<p>Private</p>', executable='/no/such/browser')).encode()
    done = subprocess.run([sys.executable, render_worker.__file__], input=job, capture_output=True)
    assert done.returncode and rendering.renderer_failure(done.stderr) == 'browser_missing'
    assert b'Private' not in done.stderr


def test_profile_photo_is_cut_to_its_frame_before_the_browser_sees_it():
    """Same cut as pages.css: centred across, a quarter of the way down."""
    import base64, io
    from PIL import Image
    from app.services.page_documents import framed_photo

    def uri(image):
        out = io.BytesIO()
        image.save(out, format='PNG')
        return 'data:image/png;base64,' + base64.b64encode(out.getvalue()).decode()
    tall = Image.new('RGB', (200, 600), 'red')
    tall.paste('blue', (0, 100, 200, 300))  # (600 - 200) * .25 = 100 from the top.
    wide = Image.new('RGB', (600, 200), 'red')
    wide.paste('blue', (200, 0, 400, 200))
    for picture in (tall, wide):
        with Image.open(io.BytesIO(base64.b64decode(framed_photo(uri(picture), 90, 90).split(',')[1]))) as cut:
            assert cut.size == (200, 200) and cut.format == 'JPEG'
            assert all(cut.getpixel(spot)[2] > 200 for spot in ((5, 5), (194, 194), (100, 100)))
    with Image.open(io.BytesIO(base64.b64decode(framed_photo(uri(Image.new('RGB', (1600, 1600))), 90, 110).split(',')[1]))) as cut:
        assert max(cut.size) == 1000


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1' or not os.getenv('CHROMIUM_EXECUTABLE'), reason='Real Chromium')
@pytest.mark.parametrize('seconds', [30, .6])
def test_nothing_is_left_on_disk_after_an_export(app, monkeypatch, tmp_path, seconds):
    from app.models.catalog import demo_profile
    from app.models.profile import Profile
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(tmp_path))
    app.config['EXPORT_TIMEOUT_SECONDS'] = seconds
    with app.test_request_context():
        document = Profile.parse(demo_profile()).document()
        if seconds > 1:
            assert rendering.export_document(document, 'pdf')[0].startswith(b'%PDF')
        else:
            monkeypatch.setattr(rendering, 'build_document_html', lambda doc: '<p>' + 'x ' * 3_000_000)
            with pytest.raises(rendering.ExportError) as caught:
                rendering.export_document(document, 'pdf')
            assert caught.value.code == 'timeout'
    assert list(tmp_path.iterdir()) == []


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1' or not os.getenv('CHROMIUM_EXECUTABLE'), reason='Real Chromium')
def test_browser_without_the_lighter_mode_still_exports(app, monkeypatch, tmp_path):
    """A server upgrade to a Chromium that refuses old headless must not stop downloads."""
    from app.services import render_worker
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(tmp_path))
    monkeypatch.setattr(render_worker, 'HEADLESS', ('--headless=old', '--headless'))
    options, tried = _browser(app), tmp_path / 'tried'
    launcher = tmp_path / 'chromium'
    launcher.write_text(f'#!/bin/bash\necho "$1" >> "{tried}"\n[ "$1" = --headless=old ] && exit 1\n'
                        f'exec "{options["executable_path"]}" "$@"\n')
    launcher.chmod(0o755)
    assert render_worker.print_directly(_sample_html(app), {**options, 'executable_path': str(launcher)}).startswith(b'%PDF')
    assert tried.read_text().split() == ['--headless=old', '--headless']


@pytest.mark.parametrize('first_works', [True, False])
def test_export_moves_to_disk_when_memory_runs_out(app, monkeypatch, tmp_path, first_works):
    memory, disk, places = tmp_path / 'memory', tmp_path / 'disk', []
    memory.mkdir()
    disk.mkdir()
    monkeypatch.setattr(rendering, 'MEMORY_FOLDER', str(memory))
    monkeypatch.setattr(rendering, 'MEMORY_NEEDED', 1)
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(disk))
    monkeypatch.setattr(rendering, 'build_document_html', lambda doc: '')
    monkeypatch.setattr(rendering, 'end_job', Mock())

    def start(*args, env, **options):
        in_memory = env['TMPDIR'].startswith(str(memory))
        places.append((in_memory, env['BIODATA_IN_MEMORY']))
        works = first_works or not in_memory
        process = Mock(returncode=0 if works else 1)
        process.communicate.return_value = (_one_page() if works else b'', b'' if works else b'The browser closed early')
        return process
    monkeypatch.setattr(rendering.subprocess, 'Popen', start)
    with app.app_context():
        assert rendering.export_document({}, 'pdf')[0].startswith(b'%PDF')
    assert places == [(True, '1')] + ([] if first_works else [(False, '')])
    assert not list(memory.iterdir()) and not list(disk.iterdir())


def test_full_memory_is_not_used(monkeypatch, tmp_path):
    monkeypatch.setattr(rendering, 'MEMORY_FOLDER', str(tmp_path))
    assert rendering.memory_folder() == str(tmp_path)
    monkeypatch.setattr(rendering, 'MEMORY_NEEDED', 1 << 60)
    assert rendering.memory_folder() is None
    monkeypatch.setattr(rendering, 'MEMORY_FOLDER', str(tmp_path / 'missing'))
    assert rendering.memory_folder() is None


def test_only_old_job_folders_are_swept(monkeypatch, tmp_path):
    import time
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(tmp_path))
    for name in ('biodata-job-old', 'biodata-job-running', 'someone-else'):
        (tmp_path / name).mkdir()
        (tmp_path / name / 'file').touch()
    for name in ('biodata-job-old', 'someone-else'):
        os.utime(tmp_path / name, (time.time() - 900,) * 2)
    rendering.sweep()
    assert sorted(x.name for x in tmp_path.iterdir()) == ['biodata-job-running', 'someone-else']


def _one_page():
    import io
    from PIL import Image
    out = io.BytesIO()
    Image.new('RGB', (10, 10)).save(out, format='PDF')
    return out.getvalue()


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1' or not os.getenv('CHROMIUM_EXECUTABLE'), reason='Real Chromium')
def test_crashed_page_is_noticed_at_once(app, monkeypatch, tmp_path):
    import time
    from app.services import render_worker
    monkeypatch.setattr(rendering.tempfile, 'tempdir', str(tmp_path))
    browser, target = render_worker.open_page(_browser(app))
    try:
        browser.session = browser.run('Target.attachToTarget', targetId=target, flatten=True)['sessionId']
        browser.run('Inspector.enable')
        started = time.monotonic()
        with pytest.raises(SystemExit, match='crashed'):
            browser.run('Page.crash')
        assert time.monotonic() - started < 10
    finally:
        browser.stop()
