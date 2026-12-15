from django.urls import path

from . import views

urlpatterns = [
    path("health/", views.HealthView.as_view()),
    path("config/", views.ConfigView.as_view()),
    path("auth/google/", views.GoogleLoginView.as_view()),
    path("auth/guest/", views.GuestLoginView.as_view()),
    path("auth/refresh/", views.RefreshView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("me/", views.MeView.as_view()),
]
