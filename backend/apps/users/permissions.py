from rest_framework.permissions import BasePermission


class IsAdminUser(BasePermission):
    """
    Grants access to authenticated staff administrators.
    """

    message = "Administrator access is required."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.role == "ADMIN"
        )


class IsSuperAdminUser(BasePermission):
    """
    Grants access only to authenticated Super Admin users.
    """

    message = "Super Admin access is required."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.is_superuser
            and user.role == "ADMIN"
        )