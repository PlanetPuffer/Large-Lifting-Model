import logging

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .coach.base import CoachError
from .models import Workout
from .serializers import (
    AdjustSerializer,
    WorkoutRequestSerializer,
    WorkoutSerializer,
    WorkoutSummarySerializer,
    WorkoutUpdateSerializer,
)

logger = logging.getLogger(__name__)


def coach_unavailable(action):
    return Response(
        {"detail": f"The coach couldn't {action} right now. Try again."},
        status=status.HTTP_502_BAD_GATEWAY,
    )


def owned_workout(request, pk):
    return get_object_or_404(Workout, pk=pk, user=request.user)


class WorkoutListView(APIView):
    def get(self, request):
        workouts = Workout.objects.filter(user=request.user)
        return Response(WorkoutSummarySerializer(workouts, many=True).data)

    def post(self, request):
        serializer = WorkoutRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            workout = services.create_workout(request.user, serializer.validated_data)
        except CoachError:
            logger.exception("Coach failed to build a workout for user %s", request.user.pk)
            return coach_unavailable("build a workout")
        return Response(WorkoutSerializer(workout).data, status=status.HTTP_201_CREATED)


class WorkoutDetailView(APIView):
    def get(self, request, pk):
        return Response(WorkoutSerializer(owned_workout(request, pk)).data)

    def patch(self, request, pk):
        workout = owned_workout(request, pk)
        serializer = WorkoutUpdateSerializer(
            data=request.data, partial=True, context={"workout": workout}
        )
        serializer.is_valid(raise_exception=True)
        workout = services.apply_update(workout, serializer.validated_data)
        return Response(WorkoutSerializer(workout).data)

    def delete(self, request, pk):
        owned_workout(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WorkoutAdjustView(APIView):
    def post(self, request, pk):
        workout = owned_workout(request, pk)
        serializer = AdjustSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            workout = services.adjust_workout(workout, serializer.validated_data["change_request"])
        except CoachError:
            logger.exception("Coach failed to adjust workout %s", workout.pk)
            return coach_unavailable("adjust that workout")
        return Response(WorkoutSerializer(workout).data, status=status.HTTP_201_CREATED)


class RecommendationView(APIView):
    def get(self, request):
        try:
            return Response(services.get_recommendation(request.user))
        except CoachError:
            logger.exception("Coach failed to recommend a workout for user %s", request.user.pk)
            return coach_unavailable("suggest a workout")
