import os
import secrets


class Config:
    APP_ENV = os.getenv('APP_ENV', 'development')
    SECRET_KEY = os.getenv('SECRET_KEY') or (secrets.token_hex(32) if APP_ENV != 'production' else None)
    MAX_CONTENT_LENGTH = 18 * 1024 * 1024
    MAX_FORM_MEMORY_SIZE = 128 * 1024
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    SESSION_COOKIE_SECURE = APP_ENV == 'production'
    WTF_CSRF_TIME_LIMIT = None  # Long editing sessions; token is still session-bound.
    RATELIMIT_STORAGE_URI = os.getenv('RATELIMIT_STORAGE_URI', 'memory://')
    RATELIMIT_HEADERS_ENABLED = True
    CHROMIUM_EXECUTABLE = os.getenv('CHROMIUM_EXECUTABLE') or None
    # Only an explicit server-side "false" opts out for restricted hosts.
    CHROMIUM_SANDBOX = os.getenv('CHROMIUM_SANDBOX', 'true').strip().lower() != 'false'
    RENDER_PYTHON_EXECUTABLE = os.getenv('RENDER_PYTHON_EXECUTABLE') or None
    EXPORT_TIMEOUT_SECONDS = int(os.getenv('EXPORT_TIMEOUT_SECONDS', '40'))
    # Public address shown on /privacy; the page marks it as missing when unset.
    PRIVACY_CONTACT_EMAIL = os.getenv('PRIVACY_CONTACT_EMAIL', '').strip()
    # For trying the form with several people on one phone: every visit starts blank.
    # Never enable for the public; it discards the visitor's saved draft.
    START_BLANK = os.getenv('START_BLANK', 'false').strip().lower() == 'true'
    TRUSTED_HOSTS = [h.strip() for h in os.getenv('TRUSTED_HOSTS', 'localhost,127.0.0.1').split(',')]
