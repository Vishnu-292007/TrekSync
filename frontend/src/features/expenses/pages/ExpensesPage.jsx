
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Plus,
  Receipt,
  Wallet,
  Pencil,
  Trash2,
  X,
  Save,
} from "lucide-react";

import {
  getExpensesByTrip,
  updateExpense,
  deleteExpense,
} from "../api/expenses.api.js";

import { useAuthStore } from "../../auth/store/auth.store.js";

import "./expenses.css";

const categories = [
  "Food",
  "Transport",
  "Accommodation",
  "Activities",
  "Shopping",
  "Other",
];

function getExpenseList(result) {
  const data = result?.data ?? result;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.expenses)) return data.expenses;
  if (Array.isArray(data?.data)) return data.data;

  return null;
}

function getId(value) {
  if (!value) return "";
  return String(value._id ?? value.id ?? value);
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

function toInputDate(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0"),
  ].join("-");
}

function getPayerName(expense, userId) {
  const payerId = getId(expense.paidBy);

  if (payerId && payerId === String(userId)) {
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
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id ?? user?.userId;

  const [editingExpense, setEditingExpense] = useState(null);

  const [editForm, setEditForm] = useState({
    description: "",
    amount: "",
    category: "Other",
    expenseDate: "",
  });

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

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

  function openEditExpense(expense) {
    setEditingExpense(expense);

    setEditForm({
      description:
        expense.description || expense.title || "",
      amount: String(expense.amount ?? ""),
      category: categories.includes(expense.category)
        ? expense.category
        : "Other",
      expenseDate: toInputDate(
        expense.expenseDate ||
        expense.date ||
        expense.createdAt
      ),
    });

    setActionError("");
    setActionSuccess("");
  }

  function closeEditExpense() {
    if (actionLoading) return;

    setEditingExpense(null);
    setActionError("");
  }

  function handleEditChange(event) {
    const { name, value } = event.target;

    setEditForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleUpdateExpense(event) {
    event.preventDefault();

    if (!editingExpense || actionLoading) return;

    setActionError("");
    setActionSuccess("");

    const amount = Number(editForm.amount);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !/^\d+(\.\d{1,2})?$/.test(editForm.amount)
    ) {
      setActionError(
        "Enter a valid amount with up to two decimal places."
      );
      return;
    }

    if (
      !editForm.description.trim() ||
      !editForm.expenseDate
    ) {
      setActionError(
        "Description and expense date are required."
      );
      return;
    }

    const paidBy = getId(editingExpense.paidBy);

    const participants = (
      editingExpense.participants ?? []
    ).map(getId).filter(Boolean);

    if (!paidBy || participants.length === 0) {
      setActionError(
        "Existing payer or participant information is unavailable. The expense cannot be edited safely."
      );
      return;
    }

    const expenseId = getId(editingExpense);

    if (!expenseId) {
      setActionError("Expense ID is missing.");
      return;
    }

    const expenseData = {
      description: editForm.description.trim(),
      amount,
      category: editForm.category,
      expenseDate: editForm.expenseDate,
      paidBy,
      participants,
    };

    setActionLoading(true);

    try {
      const response = await updateExpense(
        expenseId,
        expenseData
      );

      if (response?.success === false) {
        throw new Error(
          response.message || "Unable to update expense."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["expenses", userId, tripId],
      });

      setEditingExpense(null);
      setActionSuccess("Expense updated successfully.");
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          "Unable to update expense."
        )
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeleteExpense(expense) {
    const expenseId = getId(expense);

    if (!expenseId || actionLoading) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this expense?"
    );

    if (!confirmed) return;

    setActionLoading(true);
    setActionError("");
    setActionSuccess("");

    try {
      const response = await deleteExpense(expenseId);

      if (response?.success === false) {
        throw new Error(
          response.message || "Unable to delete expense."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["expenses", userId, tripId],
      });

      if (
        editingExpense &&
        getId(editingExpense) === expenseId
      ) {
        setEditingExpense(null);
      }

      setActionSuccess("Expense deleted successfully.");
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          "Unable to delete expense."
        )
      );
    } finally {
      setActionLoading(false);
    }
  }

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
            {actionError && (
              <div className="expenses-error" role="alert">
                {actionError}
              </div>
            )}

            {actionSuccess && (
              <div
                className="expenses-success"
                role="status"
              >
                {actionSuccess}
              </div>
            )}

            {editingExpense && (
              <section className="expense-edit-card">
                <div className="expense-edit-heading">
                  <h2>Edit expense</h2>

                  <button
                    type="button"
                    onClick={closeEditExpense}
                    disabled={actionLoading}
                    aria-label="Close edit form"
                  >
                    <X size={20} />
                  </button>
                </div>

                <form
                  onSubmit={handleUpdateExpense}
                  aria-busy={actionLoading}
                >
                  <div className="expense-edit-field">
                    <label htmlFor="edit-expense-description">
                      Description
                    </label>

                    <input
                      id="edit-expense-description"
                      name="description"
                      value={editForm.description}
                      onChange={handleEditChange}
                      maxLength={200}
                      required
                      disabled={actionLoading}
                    />
                  </div>

                  <div className="expense-edit-field">
                    <label htmlFor="edit-expense-amount">
                      Amount (INR)
                    </label>

                    <input
                      id="edit-expense-amount"
                      name="amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={editForm.amount}
                      onChange={handleEditChange}
                      required
                      disabled={actionLoading}
                    />
                  </div>

                  <div className="expense-edit-field">
                    <label htmlFor="edit-expense-category">
                      Category
                    </label>

                    <select
                      id="edit-expense-category"
                      name="category"
                      value={editForm.category}
                      onChange={handleEditChange}
                      disabled={actionLoading}
                    >
                      {categories.map((category) => (
                        <option
                          key={category}
                          value={category}
                        >
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="expense-edit-field">
                    <label htmlFor="edit-expense-date">
                      Expense date
                    </label>

                    <input
                      id="edit-expense-date"
                      name="expenseDate"
                      type="date"
                      value={editForm.expenseDate}
                      onChange={handleEditChange}
                      required
                      disabled={actionLoading}
                    />
                  </div>

                  <div className="expense-edit-actions">
                    <button
                      type="submit"
                      className="expense-save-button"
                      disabled={actionLoading}
                    >
                      <Save size={16} />
                      {actionLoading
                        ? "Saving..."
                        : "Save changes"}
                    </button>

                    <button
                      type="button"
                      className="expense-cancel-button"
                      onClick={closeEditExpense}
                      disabled={actionLoading}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}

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
                  <CalendarDays size={19} aria-hidden="true" />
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
                          {expense.description ||
                            expense.title ||
                            "Trip expense"}
                        </h3>

                        <p>
                          Paid by{" "}
                          {getPayerName(expense, userId)}
                        </p>

                        <span>
                          {formatDate(
                            expense.expenseDate ||
                            expense.date ||
                            expense.createdAt
                          )}
                        </span>

                        {expense.category && (
                          <span className="expense-category">
                            {expense.category}
                          </span>
                        )}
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

                      <div className="expense-item-actions">
                        <button
                          type="button"
                          onClick={() =>
                            openEditExpense(expense)
                          }
                          disabled={actionLoading}
                          title="Edit expense"
                          aria-label="Edit expense"
                        >
                          <Pencil size={16} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteExpense(expense)
                          }
                          disabled={actionLoading}
                          title="Delete expense"
                          aria-label="Delete expense"
                        >
                          <Trash2 size={16} />
                          Delete
                        </button>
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
