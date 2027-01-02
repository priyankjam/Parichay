# PythonAnywhere setup

The application uses a Flask factory. Do not import `app` or `run` from the
`app` package. The repository's `wsgi.py` exposes `application` and loads the
project's `.env` before configuration is imported.

## Install in the web application's virtualenv

In a PythonAnywhere Bash console:

```sh
cd /home/priyankjam/Parichay
workon myenv
python -m pip install -r requirements.txt
```

Set the Web tab's virtualenv to `/home/priyankjam/.virtualenvs/myenv`. Its
Python version must match the web application's version (3.10 in the supplied
logs). `Flask-Limiter` is already in requirements; the missing `flask_limiter`
error means it was not installed in the environment used by the web app.

## Production environment

Create or edit `/home/priyankjam/Parichay/.env` on PythonAnywhere (not the Mac's
development file):

```dotenv
APP_ENV=production
SECRET_KEY=replace-with-a-new-random-secret
TRUSTED_HOSTS=www.biodatamitra.in,priyankjam.pythonanywhere.com
CHROMIUM_EXECUTABLE=/usr/bin/chromium
CHROMIUM_SANDBOX=false
RENDER_PYTHON_EXECUTABLE=/home/priyankjam/.virtualenvs/myenv/bin/python
EXPORT_TIMEOUT_SECONDS=40
RATELIMIT_STORAGE_URI=memory://
```

Generate the secret in the console with
`python -c "import secrets; print(secrets.token_hex(32))"` and replace the
placeholder. Keep it private and stable across reloads. Never commit `.env`.
For additional domains, add their exact hostnames separated by commas, without
`https://` or paths. Use a shared limiter store before adding multiple workers.

## WSGI configuration

Replace the starter contents of
`/var/www/www_biodatamitra_in_wsgi.py` (Web tab → WSGI configuration)
with:

```python
import sys

project = '/home/priyankjam/Parichay'
if project not in sys.path:
    sys.path.insert(0, project)

from wsgi import application
```

Enable HTTPS / Force HTTPS for the web app and click **Reload**. Do not run
`app.run()` or start the development server in the WSGI file. Test `/` and
`/create` over HTTPS. Reload after changing `.env` because configuration is
read when the application starts.

## Live preview works without server Chromium

The editor uses `POST /api/preview/html`. Flask validates the included details and
returns escaped document markup; the user's browser loads local fonts and lays
out A4 pages. This route never starts Playwright or a renderer subprocess. After
pulling this update, reload the web app and hard-refresh the editor to load the
new JavaScript. No `.env` change is needed for this live-preview path.

PDF/JPG/PNG downloads and the legacy `POST /api/preview` route still need the
server renderer. A working live preview does not prove downloads are configured.

## HTTPS preview requests

Keep `Referrer-Policy: same-origin`. Flask-WTF's strict HTTPS CSRF check needs a
same-origin `Referer` as well as the session cookie and CSRF token. The former
`no-referrer` policy prevented browsers from sending it, causing preview POSTs
to return 400 on HTTPS even though HTTP local testing worked. Do not disable
CSRF or `WTF_CSRF_SSL_STRICT`. The same-origin policy sends no referrer to external
sites. Reload the web app after updating, then refresh the editor to receive the
new response header.

## Server export compatibility

The supplied direct preview test reached Chromium and failed with
`browser_sandbox_or_permissions`. PythonAnywhere documents using its preinstalled
`/usr/bin/chromium` instead of `playwright install`, with `--no-sandbox`.
Set `CHROMIUM_SANDBOX=false` in this host's `.env` to use that launch mode, then
reload the web app. Playwright adds `--no-sandbox` when `chromium_sandbox=False`.

This explicitly removes Chromium's own process sandbox, reducing defense in
depth against browser vulnerabilities. The renderer still blocks page network
requests, disables page JavaScript and service workers, uses generated escaped
HTML and normalized images, and enforces a subprocess timeout. Those safeguards
are not a replacement for OS-level browser isolation. Use a separate isolated
rendering environment if Chromium's sandbox is required by your deployment.
The default remains enabled on all hosts; only the exact environment value
`false` disables it. Profile data cannot change this setting, and failed launches
never automatically retry without a sandbox.

With `CHROMIUM_EXECUTABLE` set, the worker talks to Chromium directly over a private
pipe instead of starting Playwright's helper program, which saves several seconds per
download here. Without it, Playwright's own Chromium is used. Both draw the same PDF.

`/tmp` is a slow network disk here, so the browser's working files go in `/dev/shm`
(64 MB of memory) when 40 MB is free. If that attempt fails, the export is tried once
more on disk. `/usr/bin/chromium` 131 is started with `--headless=old`, which is about a
second quicker; versions that refuse it get the standard mode automatically.

The worker file is read afresh for every download, so a `git pull` changes live
downloads before any reload. Try a new worker first: `git fetch`, export
`origin/main` to a temporary folder with `git archive`, and render a sample there.

The worker uses the explicit virtualenv interpreter above, avoiding the embedded
uWSGI executable. Renderer errors are logged as safe
categories such as `browser_missing`, `renderer_dependency`, or
`browser_sandbox_or_permissions`; document contents are never logged.

Test editing a sample profile, live preview, and a multi-page PDF after setup;
inspect the error log if these fail. No production rendering validation has
been performed on this account.

Official references:
- [Flask deployment](https://help.pythonanywhere.com/pages/Flask/)
- [Playwright on PythonAnywhere](https://help.pythonanywhere.com/pages/Playwright/)
