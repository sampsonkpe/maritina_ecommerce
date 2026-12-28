import { useState } from "react";

import type {
  Customer,
  CreateCustomerPayload,
  UpdateCustomerPayload,
} from "../../types/customer";

import Button from "../common/Button";

interface CustomerFormProps {
  customer?: Customer | null;
  submitting?: boolean;
  submitError?: string;
  onSubmit: (
    payload: CreateCustomerPayload | UpdateCustomerPayload
  ) => Promise<void>;
  onCancel: () => void;
}

interface CustomerFormValues {
  full_name: string;
  username: string;
  email: string;
  phone: string;
  password: string;
}

function getInitialValues(
  customer: Customer | null
): CustomerFormValues {
  return {
    full_name: customer?.full_name ?? "",
    username: customer?.username ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    password: "",
  };
}

const fieldClasses = `
  min-h-11 w-full rounded-xl
  border border-(--color-border)
  bg-(--color-background)
  px-4 py-2.5
  text-sm text-(--color-text)
  outline-none transition-colors
  placeholder:text-(--color-text-muted)
  focus:border-(--color-accent)
  focus:ring-2 focus:ring-(--color-accent)/20
  disabled:cursor-not-allowed
  disabled:opacity-60
`;

function FormField({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
  autoComplete,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium">
        {label}
        {required && (
          <span className="ml-1 text-(--color-danger)">*</span>
        )}
      </span>

      <input
        className={fieldClasses}
        type={type}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
      />
    </label>
  );
}

export default function CustomerForm({
  customer = null,
  submitting = false,
  submitError = "",
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const isEditing = Boolean(customer);

  const [values, setValues] = useState<CustomerFormValues>(
    () => getInitialValues(customer)
  );

  const [validationError, setValidationError] = useState("");

  const updateField = (
    field: keyof CustomerFormValues,
    value: string
  ) => {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));

    setValidationError("");
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setValidationError("");

    const fullName = values.full_name.trim();
    const email = values.email.trim().toLowerCase();
    const phone = values.phone.trim();
    const username = values.username.trim();
    const password = values.password;

    if (!fullName) {
      setValidationError("Please enter the customer's full name.");
      return;
    }

    if (!email && !phone) {
      setValidationError(
        "Provide at least an email address or phone number."
      );
      return;
    }

    if (!isEditing && password.length < 8) {
      setValidationError(
        "The initial password must contain at least 8 characters."
      );
      return;
    }

    const commonFields = {
      full_name: fullName,
      ...(username ? { username } : {}),
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    };

    try {
      if (isEditing) {
        const payload: UpdateCustomerPayload = {
          ...commonFields,
          ...(password ? { password } : {}),
        };

        await onSubmit(payload);
      } else {
        const payload: CreateCustomerPayload = {
          ...commonFields,
          password,
        };

        await onSubmit(payload);
      }
    } catch {
      // The parent handles and displays the submission error.
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">
          {isEditing ? "Edit customer" : "Create customer"}
        </h3>

        <p className="mt-1 text-sm text-(--color-text-muted)">
          {isEditing
            ? "Update the customer's account information."
            : "Create a customer account for the store."}
        </p>
      </div>

      {(validationError || submitError) && (
        <div
          role="alert"
          className="
            rounded-xl border border-(--color-danger)/30
            bg-(--color-danger)/5 px-4 py-3
            text-sm text-(--color-danger)
          "
        >
          {validationError || submitError}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Full name"
          name="full_name"
          value={values.full_name}
          onChange={(value) => updateField("full_name", value)}
          placeholder="Customer's full name"
          required
          autoComplete="name"
        />

        <FormField
          label="Username"
          name="username"
          value={values.username}
          onChange={(value) => updateField("username", value)}
          placeholder="Optional username"
          autoComplete="username"
        />

        <FormField
          label="Email address"
          name="email"
          value={values.email}
          onChange={(value) => updateField("email", value)}
          placeholder="customer@example.com"
          type="email"
          autoComplete="email"
        />

        <FormField
          label="Phone number"
          name="phone"
          value={values.phone}
          onChange={(value) => updateField("phone", value)}
          placeholder="e.g. 024 000 0000"
          type="tel"
          autoComplete="tel"
        />

        <div className="sm:col-span-2">
          <FormField
            label={isEditing ? "New password" : "Initial password"}
            name="password"
            value={values.password}
            onChange={(value) => updateField("password", value)}
            placeholder={
              isEditing
                ? "Leave blank to keep the current password"
                : "At least 8 characters"
            }
            type="password"
            required={!isEditing}
            autoComplete="new-password"
          />

          {isEditing && (
            <p className="mt-2 text-xs text-(--color-text-muted)">
              Leave this field blank if the customer's password
              should remain unchanged.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-(--color-border) pt-5 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>

        <Button type="submit" disabled={submitting}>
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save changes"
              : "Create customer"}
        </Button>
      </div>
    </form>
  );
}