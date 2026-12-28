from django.urls import path

from .views import (
    RegisterView,
    MeView,
    LoginView,
    LogoutView,
    VerifyEmailView,
    ChangePasswordView,
)

from .admin_views import (
    AdminCustomersView,
    AdminCustomerDetailView,
    AdminCustomerCreateView,
    AdminCustomerBulkStatusView,
)

urlpatterns = [
    path("register/", RegisterView.as_view()),
    path("login/", LoginView.as_view()),
    path("me/", MeView.as_view()),
    path("logout/", LogoutView.as_view()),
    path("verify-email/<str:token>/", VerifyEmailView.as_view()),
    path("change-password/", ChangePasswordView.as_view()),
    
    path("admin/customers/", AdminCustomersView.as_view()),
    path(
        "admin/customers/<int:pk>/",
        AdminCustomerDetailView.as_view(),
    ),
    path(
        "admin/customers/create/",
        AdminCustomerCreateView.as_view(),
    ),
    path(
        "admin/customers/bulk-status/",
        AdminCustomerBulkStatusView.as_view(),
    ),
    path(
        "admin/customers/<int:pk>/",
        AdminCustomerDetailView.as_view(),
    ),
]