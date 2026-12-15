from rest_framework import serializers

from accounts.models import WorkoutType

DIFFICULTIES = ["easy", "medium", "hard"]
EQUIPMENT = ["full_gym", "dumbbells", "bodyweight", "home_basic"]


class WorkoutRequestSerializer(serializers.Serializer):
    length_minutes = serializers.IntegerField(min_value=10, max_value=120)
    difficulty = serializers.ChoiceField(choices=DIFFICULTIES)
    workout_type = serializers.ChoiceField(choices=WorkoutType.choices)
    target_area = serializers.CharField(max_length=100, allow_blank=True, default="")
    equipment = serializers.ChoiceField(choices=EQUIPMENT)
    include = serializers.CharField(max_length=500, allow_blank=True, default="")
    exclude = serializers.CharField(max_length=500, allow_blank=True, default="")
    notes = serializers.CharField(max_length=500, allow_blank=True, default="")


class AdjustSerializer(serializers.Serializer):
    change_request = serializers.CharField(min_length=1, max_length=500)


class WorkoutSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    created = serializers.DateTimeField()
    request = serializers.JSONField()
    versions = serializers.JSONField()
    selected_version = serializers.IntegerField()
    completed_at = serializers.DateTimeField(allow_null=True)
    rating = serializers.IntegerField(allow_null=True)
    comments = serializers.CharField()
    actual_minutes = serializers.IntegerField(allow_null=True)


class WorkoutSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    created = serializers.DateTimeField()
    title = serializers.SerializerMethodField()
    workout_type = serializers.SerializerMethodField()
    difficulty = serializers.SerializerMethodField()
    length_minutes = serializers.SerializerMethodField()
    completed_at = serializers.DateTimeField(allow_null=True)
    rating = serializers.IntegerField(allow_null=True)
    actual_minutes = serializers.IntegerField(allow_null=True)

    def get_title(self, obj):
        return obj.current_version["title"]

    def get_workout_type(self, obj):
        return obj.request["workout_type"]

    def get_difficulty(self, obj):
        return obj.request["difficulty"]

    def get_length_minutes(self, obj):
        return obj.request["length_minutes"]


class WorkoutUpdateSerializer(serializers.Serializer):
    selected_version = serializers.IntegerField(min_value=0, required=False)
    rating = serializers.IntegerField(min_value=1, max_value=5, allow_null=True, required=False)
    comments = serializers.CharField(max_length=2000, allow_blank=True, required=False)
    actual_minutes = serializers.IntegerField(
        min_value=1, max_value=600, allow_null=True, required=False
    )
    completed = serializers.BooleanField(required=False)

    def validate_selected_version(self, value):
        if value >= len(self.context["workout"].versions):
            raise serializers.ValidationError("No such version.")
        return value
