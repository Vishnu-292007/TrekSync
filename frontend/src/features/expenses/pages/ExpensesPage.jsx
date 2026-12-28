import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Plus,
  Receipt,
  Wallet,
} from "lucide-react";

import { getExpensesByTrip } from "../api/expenses.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./expenses.css";

function getExpenseList(result) {
  const data = result?.data ?? result;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.expenses)) return data.expenses;
  if (Array.isArray(data?.data)) return data.data;

  return null;
}

function formatAmount(amount) {
  const value = Number(amount);

  if (!Number.isFinite(value)) {
    return "Unavailable";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(date) {
  if (!date) return "Date not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Date not available";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getPayerName(expense, userId) {
  const payerId =
    expense.paidBy?._id ??
    expense.paidBy?.id ??
    expense.paidBy;

  if (payerId && String(payerId) === String(userId)) {
    return "You";
  }

  return (
    expense.paidBy?.name ||
    expense.paidByName ||
    expense.payer?.name ||
    "Group member"
  );
}

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function ExpensesPage() {
  const { tripId } = useParams();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const expensesQuery = useQuery({
    queryKey: ["expenses", userId, tripId],

    queryFn: async () => {
      const result = await getExpensesByTrip(tripId);
      const expenseList = getExpenseList(result);

      if (!expenseList) {
        throw new Error(
          "The Trip Service returned an unexpected response."
        );
      }

      return expenseList;
    },

    enabled: Boolean(userId && tripId),
    retry: false,
  });

  const expenses = expensesQuery.data ?? [];

  const loading = Boolean(
    userId && tripId && expensesQuery.isPending
  );

  const loaded = expensesQuery.isSuccess;

  const totalAmount = expenses.reduce(
    (total, expense) => {
      const amount = Number(expense.amount);

      return total + (
        Number.isFinite(amount) ? amount : 0
      );
    },
    0
  );

  const paidAmount = expenses.reduce(
    (total, expense) => {
      const amount = Number(expense.amount);

      return total + (
        expense.status === "paid" &&
        Number.isFinite(amount)
          ? amount
          : 0
      );
    },
    0
  );

  const pendingAmount = expenses.reduce(
    (total, expense) => {
      const amount = Number(expense.amount);

      return total + (
        expense.status === "pending" &&
        Number.isFinite(amount)
          ? amount
          : 0
      );
    },
    0
  );

  const hasExpenseStatuses =
    expenses.length > 0 &&
    expenses.every(
      (expense) =>
        expense.status === "paid" ||
        expense.status === "pending"
    );

  const hasValidAmounts = expenses.every(
    (expense) =>
      expense.amount !== null &&
      expense.amount !== undefined &&
      expense.amount !== "" &&
      Number.isFinite(Number(expense.amount))
  );

  const tripPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}`
    : "/trips";

  const createExpensePath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/expenses/create`
    : "/trips";

  const settlementPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/settlement`
    : "/trips";

  return (
    <div className="expenses-app">
      <main className="expenses-main">
        <Link
          to={tripPath}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Trip
        </Link>

        <section className="expenses-heading">
          <span className="expenses-eyebrow">
            <span />
            KEEP TRACK TOGETHER
          </span>

          <h1>
            Trip <em>expenses.</em>
          </h1>

          <p>
            Every shared expense, all in one place. Keep
            your group spending organised and transparent.
          </p>
        </section>

        {!userId && (
          <div className="expenses-error" role="alert">
            Unable to retrieve your account details.
            Please sign out and sign in again.
          </div>
        )}

        {!tripId && (
          <div className="expenses-error" role="alert">
            Please select a trip to view its expenses.

            <Link
              to="/trips"
              className="ml-2 font-semibold underline"
            >
              View trips
            </Link>
          </div>
        )}

        {loading && (
          <section
            className="expenses-access-card"
            aria-busy="true"
          >
            <div className="expenses-access-title">
              <Wallet size={21} aria-hidden="true" />

              <div>
                <h2>Trip expenses</h2>

                <p role="status">
                  Loading your trip expenses...
                </p>
              </div>
            </div>
          </section>
        )}

        {expensesQuery.isError && (
          <div className="expenses-error" role="alert">
            <p>
              {getErrorMessage(
                expensesQuery.error,
                "Unable to load expenses."
              )}
            </p>

            <button
              type="button"
              className="expenses-add-button mt-3"
              onClick={() => expensesQuery.refetch()}
              disabled={expensesQuery.isFetching}
            >
              {expensesQuery.isFetching
                ? "Retrying..."
                : "Try again"}
            </button>
          </div>
        )}

        {loaded && (
          <>
            <section
              className="expenses-summary"
              aria-label="Expense summary"
            >
              <article className="expenses-summary-card expenses-total">
                <span className="expenses-summary-icon">
                  <Wallet size={19} aria-hidden="true" />
                </span>

                <p>Total expenses</p>

                <h2>
                  {hasValidAmounts
                    ? formatAmount(totalAmount)
                    : "Unavailable"}
                </h2>
              </article>

              <article className="expenses-summary-card">
                <span className="expenses-summary-icon">
                  <Receipt size={19} aria-hidden="true" />
                </span>

                <p>Paid amount</p>

                <h2>
                  {expenses.length === 0
                    ? formatAmount(0)
                    : hasExpenseStatuses && hasValidAmounts
                      ? formatAmount(paidAmount)
                      : "Unavailable"}
                </h2>
              </article>

              <article className="expenses-summary-card">
                <span className="expenses-summary-icon">
                  <CalendarDays
                    size={19}
                    aria-hidden="true"
                  />
                </span>

                <p>Pending amount</p>

                <h2>
                  {expenses.length === 0
                    ? formatAmount(0)
                    : hasExpenseStatuses && hasValidAmounts
                      ? formatAmount(pendingAmount)
                      : "Unavailable"}
                </h2>
              </article>
            </section>

            {expenses.length > 0 && !hasExpenseStatuses && (
              <p className="my-4 text-sm text-muted">
                Payment status totals are unavailable because
                some expenses do not include a supported
                payment status.
              </p>
            )}

            {!hasValidAmounts && (
              <p
                className="my-4 text-sm text-error"
                role="alert"
              >
                Some expenses contain missing or invalid
                amounts. Summary totals are unavailable.
              </p>
            )}

            <section className="expenses-list-section">
              <div className="expenses-list-heading">
                <div>
                  <span className="expenses-section-label">
                    YOUR TRIP SPENDING
                  </span>

                  <h2>All expenses</h2>

                  <p>
                    {expenses.length}{" "}
                    {expenses.length === 1
                      ? "expense"
                      : "expenses"}{" "}
                    recorded
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to={settlementPath}
                    className="inline-flex items-center gap-2 rounded-lg border border-primary px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/5"
                  >
                    <Wallet size={17} aria-hidden="true" />
                    Settlement
                  </Link>

                  <Link
                    to={createExpensePath}
                    className="expenses-add-button"
                  >
                    <Plus size={17} aria-hidden="true" />
                    Add expense
                  </Link>
                </div>
              </div>

              {expenses.length === 0 ? (
                <div className="expenses-empty">
                  <span className="expenses-empty-icon">
                    <Receipt size={27} aria-hidden="true" />
                  </span>

                  <h3>No expenses yet</h3>

                  <p>
                    Start tracking your trip spending by
                    adding your first expense.
                  </p>

                  <Link to={createExpensePath}>
                    Add your first expense

                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              ) : (
                <div className="expenses-list">
                  {expenses.map((expense, index) => (
                    <article
                      className="expense-item"
                      key={
                        expense._id ||
                        expense.id ||
                        index
                      }
                    >
                      <span className="expense-item-icon">
                        <Receipt
                          size={20}
                          aria-hidden="true"
                        />
                      </span>

                      <div className="expense-item-details">
                        <h3>
                          {expense.title ||
                            expense.description ||
                            "Trip expense"}
                        </h3>

                        <p>
                          Paid by{" "}
                          {getPayerName(expense, userId)}
                        </p>

                        <span>
                          {formatDate(
                            expense.date ||
                              expense.createdAt
                          )}
                        </span>
                      </div>

                      <div className="expense-item-amount">
                        <strong>
                          {expense.amount === null ||
                          expense.amount === undefined ||
                          expense.amount === ""
                            ? "Unavailable"
                            : formatAmount(expense.amount)}
                        </strong>

                        <span
                          className={
                            expense.status === "paid"
                              ? "paid"
                              : expense.status === "pending"
                                ? "pending"
                                : "text-muted"
                          }
                        >
                          {expense.status || "Recorded"}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="expenses-footer">
        TREKSYNC · GO TOGETHER. GO FURTHER.
      </footer>
    </div>
  );
}

export default ExpensesPage;