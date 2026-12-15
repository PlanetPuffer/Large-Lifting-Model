from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Profile

User = get_user_model()


class GoogleSignInError(Exception):
    pass


class GoogleUnavailableError(GoogleSignInError):
    pass


def get_or_create_profile(user, **defaults):
    profile, _ = Profile.objects.get_or_create(user=user, defaults=defaults)
    return profile


def verify_google_credential(credential):
    if not settings.GOOGLE_CLIENT_ID:
        raise GoogleSignInError("Google sign-in is not configured")
    try:
        claims = id_token.verify_oauth2_token(
            credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID
        )
    except TransportError as exc:
        raise GoogleUnavailableError("Could not reach Google to verify the credential") from exc
    except (ValueError, GoogleAuthError) as exc:
        raise GoogleSignInError("Invalid Google credential") from exc
    if not claims.get("email") or not claims.get("email_verified"):
        raise GoogleSignInError("Google account has no verified email")
    return claims


def get_or_create_google_user(claims):
    email = claims["email"].lower()
    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        user = User(
            username=email,
            email=email,
            first_name=claims.get("given_name", ""),
            last_name=claims.get("family_name", ""),
        )
        user.set_unusable_password()
        try:
            with transaction.atomic():
                user.save()
        except IntegrityError:
            # A concurrent sign-in created the same user first.
            user = User.objects.get(username=email)
    get_or_create_profile(user)
    return user


def issue_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}
