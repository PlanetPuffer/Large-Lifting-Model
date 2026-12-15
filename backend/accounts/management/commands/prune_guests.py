from datetime import timedelta

from django.core.management.base import BaseCommand

from accounts.demo import prune_guests


class Command(BaseCommand):
    help = "Delete demo guest accounts, and their workouts, older than the given age."

    def add_arguments(self, parser):
        parser.add_argument("--hours", type=int, default=24)

    def handle(self, *args, **options):
        count = prune_guests(timedelta(hours=options["hours"]))
        self.stdout.write(f"Deleted {count} guest account(s).")
