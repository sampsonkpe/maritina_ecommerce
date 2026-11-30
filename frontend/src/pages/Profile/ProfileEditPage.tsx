import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { authService } from "../../services/authService";
import type { Profile } from "../../services/authService";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";

interface FormData {
  full_name: string;
  username: string;
  phone: string;
}

type FieldErrors = Partial<Record<keyof FormData, string>>;

interface ApiErrorResponse {
  response?: {
    data?: unknown;
  };
}

const FORM_FIELDS: (keyof FormData)[] = [
  "full_name",
  "username",
  "phone",
];

function getErrorResponse(error: unknown): unknown {
  if (
    typeof error === "object" &&
    error !== null &&
    "response" in error
  ) {
    return (error as ApiErrorResponse).response?.data;
  }

  return undefined;
}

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
  const data = getErrorResponse(error);
  const fieldErrors: FieldErrors = {};

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      fieldErrors: {},
      message: "Unable to update your profile. Please try again.",
    };
  }

  const responseData = data as Record<string, unknown>;
  const generalMessages: string[] = [];

  for (const [key, value] of Object.entries(responseData)) {
    const messages = getErrorMessages(value);

    if (messages.length === 0) {
      continue;
    }

    if (FORM_FIELDS.includes(key as keyof FormData)) {
      fieldErrors[key as keyof FormData] = messages.join(" ");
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
          ? "Unable to update your profile. Please try again."
          : null,
  };
}

export default function ProfileEditPage() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [formData, setFormData] = useState<FormData>({
    full_name: "",
    username: "",
    phone: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await authService.getProfile();

        setProfile(data);
        setFormData({
          full_name: data.full_name,
          username: data.username ?? "",
          phone: data.phone ?? "",
        });
      } catch (error) {
        console.error("Failed to load profile:", error);
        setError("Unable to load your profile.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    const field = name as keyof FormData;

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setFieldErrors({});

    if (!formData.full_name.trim()) {
      setFieldErrors({
        full_name: "Full name is required.",
      });
      return;
    }

    setSaving(true);

    try {
      await authService.updateProfile({
        full_name: formData.full_name.trim(),
        username: formData.username.trim() || undefined,
        phone: formData.phone.trim() || null,
      });

      navigate("/profile", {
        replace: true,
        state: {
          profileUpdated: true,
        },
      });
    } catch (error: unknown) {
      console.error("Failed to update profile:", error);

      const parsedErrors = parseApiErrors(error);

      setFieldErrors(parsedErrors.fieldErrors);
      setError(parsedErrors.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-sm text-(--color-text-muted)">
          Loading profile...
        </p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-6">
          <p className="text-sm text-(--color-error)">
            {error ?? "Unable to load your profile."}
          </p>

          <Link
            to="/profile"
            className="
              mt-5
              inline-flex
              items-center
              gap-2
              text-sm
              font-medium
              text-(--color-text)
              transition-opacity
              hover:opacity-70
            "
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Profile
          </Link>
        </div>
      </div>
    );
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
          Edit Profile
        </h1>

        <p className="mt-1 text-sm text-(--color-text-muted)">
          Update your personal information.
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
            <Input
              label="Full Name"
              name="full_name"
              type="text"
              value={formData.full_name}
              onChange={handleChange}
              error={fieldErrors.full_name}
              required
            />

            <Input
              label="Username"
              name="username"
              type="text"
              value={formData.username}
              onChange={handleChange}
              error={fieldErrors.username}
            />

            <Input
              label="Phone"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              error={fieldErrors.phone}
            />

            <div>
              <Input
                label="Email"
                id="email"
                type="email"
                value={profile.email ?? ""}
                disabled
              />

              <p className="mt-2 text-xs text-(--color-text-muted)">
                Email changes require a separate verification
                process.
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
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}