import { useState } from "react";

import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";

import { useAuthStore } from "../store/auth.store.js";
import { loginSchema } from "../schemas/auth.schema.js";

import AuthLayout from "../../../layouts/AuthLayout.jsx";
import Button from "../../../components/ui/Button.jsx";
import Input from "../../../components/ui/Input.jsx";

function LoginPage() {
  const login = useAuthStore((state) => state.login);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const navigate = useNavigate();
  const location = useLocation();

  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const destination = location.state?.from;

  const redirectTo = destination
    ? `${destination.pathname}${destination.search || ""}${destination.hash || ""}`
    : "/dashboard";

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  async function onSubmit(credentials) {
    setServerError("");

    try {
      await login(credentials);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(
        error.response?.data?.message ||
          "Unable to log in. Please try again."
      );
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      description="Your next adventure is waiting. Log in to continue your journey."
      footer={
        <p className="text-charcoal/75">
          New to TrekSync?{" "}
          <Link
            to="/register"
            className="font-bold text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>
      }
    >
      {location.state?.registrationSuccess && (
        <div
          role="status"
          className="
            mb-6 flex items-start gap-3 rounded-lg
            border border-success/20 bg-success/5
            p-4 text-sm text-success
          "
        >
          <CheckCircle2
            size={20}
            className="shrink-0"
            aria-hidden="true"
          />

          <span>
            Account created successfully.
            Log in to begin your journey.
          </span>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5"
        noValidate
      >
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
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password?.message}
          disabled={isSubmitting}
          {...register("password")}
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
          className="w-full"
        >
          {isSubmitting ? "Logging in..." : "Log in"}

          {!isSubmitting && (
            <ArrowRight size={18} aria-hidden="true" />
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;