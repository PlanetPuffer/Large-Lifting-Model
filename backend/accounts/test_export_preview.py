import json

from django.contrib.auth import get_user_model
from django.core.management import call_command

from accounts.management.commands.export_preview import DEFAULT_OUT

User = get_user_model()


def test_export_matches_the_committed_preview_fixtures_and_leaves_no_guest(db, tmp_path):
    call_command("export_preview", out=tmp_path)

    assert not User.objects.exists()
    for name in ("guest.json", "coach.json"):
        assert (tmp_path / name).read_bytes() == (DEFAULT_OUT / name).read_bytes(), (
            f"{name} is stale. Run `python manage.py export_preview` in backend/ and commit it."
        )
    guest = json.loads((tmp_path / "guest.json").read_text())
    assert sorted(w["id"] for w in guest["workouts"]) == list(range(1, 14))
