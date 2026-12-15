from django.db import migrations


def add_based_on(apps, schema_editor):
    # Earlier rewrites didn't record their parent, and it can't be recovered after a revert.
    Workout = apps.get_model("workouts", "Workout")
    for workout in Workout.objects.all():
        if all("based_on" in version for version in workout.versions):
            continue
        workout.versions = [{"based_on": None, **version} for version in workout.versions]
        workout.save(update_fields=["versions"])


class Migration(migrations.Migration):
    dependencies = [("workouts", "0001_initial")]

    operations = [migrations.RunPython(add_based_on, migrations.RunPython.noop)]
