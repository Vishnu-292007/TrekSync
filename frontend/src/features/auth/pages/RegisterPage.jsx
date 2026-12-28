import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, AlertCircle } from "lucide-react";

import { useAuthStore } from "../store/auth.store.js";
import { registerSchema } from "../schemas/auth.schema.js";

import AuthLayout from "../../../layouts/AuthLayout.jsx";
import Button from "../../../components/ui/Button.jsx";
import Input from "../../../components/ui/Input.jsx";

function RegisterPage() {
  const registerUser = useAuthStore(
    (state) => state.register
  );

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const navigate = useNavigate();

  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  async function onSubmit(formData) {
    setServerError("");

    try {
      await registerUser({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
      });

      navigate("/login", {
        replace: true,
        state: {
          registrationSuccess: true,
        },
      });
    } catch (error) {
      setServerError(
        error.response?.data?.message ||
          "Unable to create your account. Please try again."
      );
    }
  }

  return (
    <AuthLayout
      title="Your journey starts here"
      description="Join TrekSync and discover a better way to explore the world together."
      footer={
        <p className="text-charcoal/75">
          Already part of TrekSync?{" "}
          <Link
            to="/login"
            className="font-bold text-primary hover:underline"
          >
            Log in
          </Link>
        </p>
      }
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <Input
          label="Full name"
          type="text"
          placeholder="Enter your full name"
          autoComplete="name"
          error={errors.name?.message}
          disabled={isSubmitting}
          {...register("name")}
        />

        <Input
          label="Email address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email?.message}
          disabled={isSubmitting}
          {...register("email")}
        />

        <Input
          label="Phone number"
          type="tel"
          placeholder="Enter your phone number"
          autoComplete="tel"
          error={errors.phone?.message}
          disabled={isSubmitting}
          {...register("phone")}
        />

        <Input
          label="Password"
          type="password"
          placeholder="Create a password"
          autoComplete="new-password"
          error={errors.password?.message}
          disabled={isSubmitting}
          {...register("password")}
        />

        <Input
          label="Confirm password"
          type="password"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          disabled={isSubmitting}
          {...register("confirmPassword")}
        />

        {serverError && (
          <div
            role="alert"
            className="
              flex items-start gap-3 rounded-lg
              border border-error/20 bg-error/5
              p-4 text-sm text-error
            "
          >
            <AlertCircle
              size={20}
              className="shrink-0"
              aria-hidden="true"
            />

            <span>{serverError}</span>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          className="mt-2 w-full"
        >
          {isSubmitting
            ? "Creating your account..."
            : "Start exploring"}

          {!isSubmitting && (
            <ArrowRight size={18} aria-hidden="true" />
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default RegisterPage;