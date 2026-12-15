from django.urls import path

from . import views

urlpatterns = [
    path("workouts/", views.WorkoutListView.as_view()),
    path("workouts/<int:pk>/", views.WorkoutDetailView.as_view()),
    path("workouts/<int:pk>/adjust/", views.WorkoutAdjustView.as_view()),
    path("recommendation/", views.RecommendationView.as_view()),
]
