import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APIClient

from accounts import services


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def user(db):
    user = get_user_model().objects.create_user(
        username="ada@example.com", email="ada@example.com", first_name="Ada", last_name="Lovelace"
    )
    services.get_or_create_profile(user)
    return user


@pytest.fixture
def tokens(user):
    return services.issue_tokens(user)


@pytest.fixture
def auth_client(client, tokens):
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client


@pytest.fixture
def other_client(db):
    user = get_user_model().objects.create_user(
        username="grace@example.com", email="grace@example.com", first_name="Grace"
    )
    services.get_or_create_profile(user, injuries="Torn right hamstring")
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {services.issue_tokens(user)['access']}")
    client.user = user
    return client


@pytest.fixture(autouse=True)
def _clear_throttle_cache():
    cache.clear()
