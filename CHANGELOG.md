# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- Backend upgraded to Python 3.12 and Django 5.2 LTS, with psycopg 3.
- Backend configuration comes from environment variables (see `.env.example`) instead of an ini file.
- Sign-in verifies a Google ID token (`POST /api/auth/google/`) instead of the OAuth code exchange.
- API routes moved to `/api/` (`/api/me/`, `/api/auth/refresh/`, `/api/auth/logout/`, `/api/config/`, `/api/health/`).
- Profile fields renamed and consolidated into one `Profile` model with contract enums.
- Backend now runs in Docker Compose with PostgreSQL 17.

### Removed

- django-allauth, dj-rest-auth, django-sslserver and django-extensions.
- The ini config file and its template.
- The `workout` app, which is rebuilt in a following release.
