import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import {
  ArrowLeft,
  UserRound,
  Mail,
  Phone,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import { useAuthStore } from "../../auth/store/auth.store.js";
import { getUserProfile } from "../../auth/api/auth.api.js";

import Button from "../../../components/ui/Button.jsx";

function ProfilePage() {
  const accessToken = useAuthStore(
    (state) => state.accessToken
  );

  const user = useAuthStore((state) => state.user);

  const {
    data,
    isPending,
    isError,
    isFetching,
    refetch,
    error,
  } = useQuery({
    queryKey: ["user", "profile", user?._id || user?.id],
    queryFn: () => getUserProfile(accessToken),
    enabled: Boolean(accessToken),
    retry: false,
  });

  const profile = data?.data;

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 lg:px-12">
      <Link
        to="/dashboard"
        className="
          mb-8 inline-flex items-center gap-2
          text-sm font-semibold text-primary
          hover:underline
        "
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Back to dashboard
      </Link>

      <p className="font-semibold text-primary">
        Your TrekSync account
      </p>

      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
        My profile
      </h1>

      <p className="mt-3 text-charcoal/75">
        View your personal information and travel identity.
      </p>

      {isPending && (
        <div
          role="status"
          className="
            mt-8 flex items-center justify-center
            gap-3 border border-border bg-surface p-12
            text-primary
          "
        >
          <LoaderCircle
            size={24}
            className="animate-spin"
            aria-hidden="true"
          />

          Loading your profile...
        </div>
      )}

      {isError && (
        <section
          role="alert"
          className="
            mt-8 border border-error/20
            bg-surface p-6
          "
        >
          <div className="flex items-center gap-3 text-error">
            <AlertCircle size={24} aria-hidden="true" />

            <h2 className="text-lg">
              Unable to load your profile
            </h2>
          </div>

          <p className="mt-3 text-charcoal/75">
            {error?.response?.data?.message ||
              "Something went wrong. Please try again."}
          </p>

          <Button
            variant="outline"
            className="mt-5"
            onClick={() => refetch()}
            loading={isFetching}
          >
            <RefreshCw size={18} aria-hidden="true" />
            Try again
          </Button>
        </section>
      )}

      {profile && (
        <>
          <section
            className="
              mt-8 flex flex-wrap items-center
              gap-6 bg-primary p-8 text-white
            "
          >
            <div
              className="
                flex size-24 shrink-0 items-center
                justify-center rounded-full
                bg-white/15 text-4xl font-bold
              "
              aria-hidden="true"
            >
              {profile.name?.trim()?.charAt(0)?.toUpperCase() || "T"}
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-secondary">
                TrekSync traveller
              </p>

              <h2 className="mt-2 break-words text-3xl">
                {profile.name || "Traveller"}
              </h2>

              <p className="mt-2 break-all text-white/85">
                {profile.email || "Email not available"}
              </p>
            </div>
          </section>

          <section className="mt-8 border border-border bg-surface p-8">
            <h2 className="text-xl font-bold">
              Personal information
            </h2>

            <dl className="mt-6 divide-y divide-border">
              <div className="flex items-start gap-4 py-5">
                <UserRound
                  size={22}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <dt className="text-sm text-charcoal/75">
                    Full name
                  </dt>

                  <dd className="mt-1 break-words font-semibold">
                    {profile.name || "Not available"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-4 py-5">
                <Mail
                  size={22}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <dt className="text-sm text-charcoal/75">
                    Email address
                  </dt>

                  <dd className="mt-1 break-all font-semibold">
                    {profile.email || "Not available"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-4 py-5">
                <Phone
                  size={22}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <dt className="text-sm text-charcoal/75">
                    Phone number
                  </dt>

                  <dd className="mt-1 break-words font-semibold">
                    {profile.phone || "Not available"}
                  </dd>
                </div>
              </div>
            </dl>
          </section>
        </>
      )}
    </main>
  );
}

export default ProfilePage;