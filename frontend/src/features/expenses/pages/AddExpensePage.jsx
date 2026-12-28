import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  CalendarDays,
  IndianRupee,
  Receipt,
  Wallet,
} from "lucide-react";

import { createExpense } from "../api/expenses.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./add-expense.css";

function getTodayDate() {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

function AddExpensePage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const userId = user?._id ?? user?.id;

  const [formData, setFormData] = useState(() => ({
    title: "",
    amount: "",
    category: "Food",
    description: "",
    paidBy: "",
    date: getTodayDate(),
  }));

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const expensesPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/expenses`
    : "/trips";

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!userId) {
      setError(
        "Unable to retrieve your account details. Please sign in again."
      );
      return;
    }

    if (!tripId) {
      setError(
        "Please select a trip before adding an expense."
      );
      return;
    }

    if (!formData.title.trim()) {
      setError("Expense title is required.");
      return;
    }

    const amount = Number(formData.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError(
        "Please enter a valid amount greater than zero."
      );
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(formData.amount)) {
      setError(
        "Please enter an amount with no more than two decimal places."
      );
      return;
    }

    if (!formData.paidBy.trim()) {
      setError("Please specify who paid for this expense.");
      return;
    }

    if (!formData.date) {
      setError("Expense date is required.");
      return;
    }

    const expenseDate = new Date(
      `${formData.date}T00:00:00`
    );

    if (Number.isNaN(expenseDate.getTime())) {
      setError("Please enter a valid expense date.");
      return;
    }

    const expenseData = {
      title: formData.title.trim(),
      amount,
      category: formData.category,
      description: formData.description.trim(),
      paidBy: formData.paidBy.trim(),
      date: expenseDate.toISOString(),
    };

    try {
      setLoading(true);

      const response = await createExpense(
        tripId,
        expenseData
      );

      if (response?.success === false) {
        throw new Error(
          response.message || "Unable to create expense."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["expenses", userId, tripId],
      });

      navigate(expensesPath, {
        replace: true,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to create expense."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="add-expense-app">
      <main className="add-expense-main">
        <Link
          to={expensesPath}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Expenses
        </Link>

        <section className="add-expense-heading">
          <span className="add-expense-eyebrow">
            <span />
            TRACK EVERY CONTRIBUTION
          </span>

          <h1>
            Add an <em>expense.</em>
          </h1>

          <p>
            Record shared spending and keep everyone
            on the same page.
          </p>
        </section>

        <section className="add-expense-card">
          <div className="add-expense-card-heading">
            <span className="add-expense-icon">
              <Receipt size={23} aria-hidden="true" />
            </span>

            <div>
              <h2>Expense information</h2>

              <p>
                Enter the details of your trip expense.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            aria-busy={loading}
          >
            {!userId && (
              <div
                className="add-expense-error"
                role="alert"
              >
                Unable to retrieve your account details.
                Please sign out and sign in again.
              </div>
            )}

            {!tripId && (
              <div
                className="add-expense-error"
                role="alert"
              >
                Please select a trip before adding an expense.
              </div>
            )}

            <div className="add-expense-field">
              <label htmlFor="expense-title">
                Expense Title
              </label>

              <input
                id="expense-title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Lunch, Hotel booking"
                maxLength={100}
                disabled={loading}
                required
              />
            </div>

            <div className="add-expense-form-row">
              <div className="add-expense-field">
                <label htmlFor="expense-amount">
                  <IndianRupee
                    size={15}
                    aria-hidden="true"
                  />
                  Amount (INR)
                </label>

                <input
                  id="expense-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={formData.amount}
                  onChange={handleChange}
                  placeholder="Enter amount"
                  disabled={loading}
                  required
                />
              </div>

              <div className="add-expense-field">
                <label htmlFor="expense-category">
                  Category
                </label>

                <select
                  id="expense-category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  disabled={loading}
                >
                  <option>Food</option>
                  <option>Transport</option>
                  <option>Accommodation</option>
                  <option>Activities</option>
                  <option>Shopping</option>
                  <option>Other</option>
                </select>
              </div>
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-paid-by">
                Paid By
              </label>

              <input
                id="expense-paid-by"
                name="paidBy"
                value={formData.paidBy}
                onChange={handleChange}
                placeholder="Enter payer name or user ID"
                disabled={loading}
                required
              />

              <button
                type="button"
                className="mt-2 self-start text-sm font-semibold text-primary underline"
                disabled={loading || !userId}
                onClick={() =>
                  setFormData((previous) => ({
                    ...previous,
                    paidBy: String(userId),
                  }))
                }
              >
                I paid for this expense
              </button>
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-date">
                <CalendarDays
                  size={15}
                  aria-hidden="true"
                />
                Expense Date
              </label>

              <input
                id="expense-date"
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                disabled={loading}
                required
              />
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-description">
                Description
              </label>

              <textarea
                id="expense-description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Add some details about this expense..."
                rows={4}
                disabled={loading}
              />
            </div>

            {error && (
              <div
                className="add-expense-error"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="add-expense-actions">
              <Link
                to={expensesPath}
                className="add-expense-cancel"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={loading || !tripId || !userId}
              >
                <Wallet size={17} aria-hidden="true" />

                {loading
                  ? "Saving..."
                  : "Save Expense"}
              </button>
            </div>
          </form>
        </section>
      </main>

      <footer className="add-expense-footer">
        TREKSYNC · GO TOGETHER. GO FURTHER.
      </footer>
    </div>
  );
}

export default AddExpensePage;