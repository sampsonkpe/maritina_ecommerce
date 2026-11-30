import { useState } from "react";
import type { ChangeEvent, ComponentProps } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Eye,
  EyeOff,
} from "lucide-react";

import { authService } from "../../services/authService";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";

interface FormData {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

type PasswordFieldName = keyof FormData;

type FieldErrors = Partial<Record<PasswordFieldName, string>>;

type PasswordFieldProps = {
  label: string;
  name: PasswordFieldName;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  show: boolean;
  onToggle: () => void;
  error?: string;
};

function getErrorMessages(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(getErrorMessages);
  }

  return [];
}

function parseApiErrors(error: unknown): {
  fieldErrors: FieldErrors;
  message: string | null;
} {
  const responseData =
    typeof error === "object" &&
    error !== null &&
    "response" in error &&
    typeof error.response === "object" &&
    error.response !== null &&
    "data" in error.response
      ? error.response.data
      : undefined;

  if (
    !responseData ||
    typeof responseData !== "object" ||
    Array.isArray(responseData)
  ) {
    return {
      fieldErrors: {},
      message: "Unable to change your password. Please try again.",
    };
  }

  const fieldErrors: FieldErrors = {};
  const generalMessages: string[] = [];

  const data = responseData as Record<string, unknown>;

  for (const [key, value] of Object.entries(data)) {
    const messages = getErrorMessages(value);

    if (messages.length === 0) {
      continue;
    }

    if (
      key === "current_password" ||
      key === "new_password"
    ) {
      fieldErrors[key] = messages.join(" ");
    } else {
      generalMessages.push(...messages);
    }
  }

  return {
    fieldErrors,
    message:
      generalMessages.length > 0
        ? generalMessages.join(" ")
        : Object.keys(fieldErrors).length === 0
          ? "Unable to change your password. Please try again."
          : null,
  };
}

export default function ChangePasswordPage() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState<FormData>({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    const field = name as PasswordFieldName;

    setFormData((current) => ({
      ...current,
      [field]: value,
    }));

    setFieldErrors((current) => {
      const updated = { ...current };
      delete updated[field];
      return updated;
    });

    setError(null);
  }

  function togglePassword(
    field: "current" | "new" | "confirm"
  ) {
    setShowPasswords((current) => ({
      ...current,
      [field]: !current[field],
    }));
  }

  async function handleSubmit(
    event: Parameters<
      NonNullable<ComponentProps<"form">["onSubmit"]>
    >[0]
  ) {
    event.preventDefault();

    setError(null);
    setFieldErrors({});

    if (formData.new_password.length < 6) {
      setFieldErrors({
        new_password: "Your new password must be at least 6 characters long.",
      });
      return;
    }

    if (
      formData.new_password !==
      formData.confirm_password
    ) {
      setFieldErrors({
        confirm_password: "New passwords do not match.",
      });
      return;
    }

    if (
      formData.current_password ===
      formData.new_password
    ) {
      setFieldErrors({
        new_password: "Your new password must be different from your current password.",
      });
      return;
    }

    setSaving(true);

    try {
      await authService.changePassword({
        current_password: formData.current_password,
        new_password: formData.new_password,
        confirm_password: formData.confirm_password,
      });

      navigate("/profile", {
        replace: true,
        state: {
          passwordChanged: true,
        },
      });
    } catch (error: unknown) {
      console.error("Failed to change password:", error);

      const parsedErrors = parseApiErrors(error);

      setFieldErrors(parsedErrors.fieldErrors);
      setError(parsedErrors.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Back */}
      <Button
        to="/profile"
        variant="secondary"
        rounded="full"
        className="mb-6 inline-flex items-center gap-2"
      >
        <ArrowLeft
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
        />
        Back to Profile
      </Button>

      {/* Header */}
      <div className="mt-7 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-(--color-text)">
          Change Password
        </h1>

        <p className="mt-1 text-sm text-(--color-text-muted)">
          Update your password to keep your account secure.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-8">
        <div
          className="
            rounded-3xl
            border
            border-(--color-border)
            bg-(--color-surface)
            p-5
            sm:p-6
          "
        >
          <div className="space-y-5">
            <PasswordField
              label="Current Password"
              name="current_password"
              value={formData.current_password}
              onChange={handleChange}
              show={showPasswords.current}
              onToggle={() => togglePassword("current")}
              error={fieldErrors.current_password}
            />

            <PasswordField
              label="New Password"
              name="new_password"
              value={formData.new_password}
              onChange={handleChange}
              show={showPasswords.new}
              onToggle={() => togglePassword("new")}
              error={fieldErrors.new_password}
            />

            <PasswordField
              label="Confirm New Password"
              name="confirm_password"
              value={formData.confirm_password}
              onChange={handleChange}
              show={showPasswords.confirm}
              onToggle={() => togglePassword("confirm")}
              error={fieldErrors.confirm_password}
            />

            <div className="flex items-start gap-2 pt-1">
              <div
                className="
                  mt-1
                  h-1.5
                  w-1.5
                  shrink-0
                  rounded-full
                  bg-(--color-text-muted)
                "
              />

              <p className="text-xs leading-5 text-(--color-text-muted)">
                Your password must be at least 6 characters long.
              </p>
            </div>

            {/* General Error */}
            {error && (
              <div
                role="alert"
                className="
                  rounded-(--radius-md)
                  border
                  border-(--color-error)
                  bg-(--color-error-surface)
                  px-4
                  py-3
                  text-sm
                  text-(--color-error)
                "
              >
                {error}
              </div>
            )}
          </div>

          {/* Actions */}
          <div
            className="
              mt-8
              flex
              flex-col-reverse
              gap-3
              sm:flex-row
              sm:justify-center
            "
          >
            <Button
              to="/profile"
              variant="secondary"
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto"
            >
              {saving ? "Updating..." : "Update Password"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function PasswordField({
  label,
  name,
  value,
  onChange,
  show,
  onToggle,
  error,
}: PasswordFieldProps) {
  return (
    <div className="relative">
      <Input
        label={label}
        id={name}
        name={name}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        error={error}
        required
        autoComplete={
          name === "current_password"
            ? "current-password"
            : "new-password"
        }
        className="pr-12"
      />

      <button
        type="button"
        onClick={onToggle}
        aria-label={show ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={show}
        className="
          absolute
          right-3
          top-[2.125rem]
          rounded-lg
          p-1
          text-(--color-text-muted)
          transition-colors
          duration-200
          hover:bg-(--color-surface-muted)
          hover:text-(--color-text)
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-(--color-accent)
        "
      >
        {show ? (
          <EyeOff size={18} aria-hidden="true" />
        ) : (
          <Eye size={18} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}