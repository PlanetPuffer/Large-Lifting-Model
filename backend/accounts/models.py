from django.conf import settings
from django.db import models


class Gender(models.TextChoices):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class Experience(models.TextChoices):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class WorkoutType(models.TextChoices):
    STRENGTH = "strength"
    HYPERTROPHY = "hypertrophy"
    CARDIO = "cardio"
    HIIT = "hiit"
    CIRCUIT = "circuit"
    MOBILITY = "mobility"
    YOGA = "yoga"


class Profile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    is_guest = models.BooleanField(default=False)
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=10, choices=Gender.choices, null=True, blank=True)
    height_cm = models.FloatField(null=True, blank=True)
    weight_kg = models.FloatField(null=True, blank=True)
    experience = models.CharField(max_length=20, choices=Experience.choices, null=True, blank=True)
    favourite_type = models.CharField(
        max_length=20, choices=WorkoutType.choices, null=True, blank=True
    )
    goal = models.CharField(max_length=255, blank=True, default="")
    injuries = models.TextField(blank=True, default="")
    notes = models.TextField(blank=True, default="")

    @property
    def onboarded(self):
        return bool(self.experience and self.favourite_type)
