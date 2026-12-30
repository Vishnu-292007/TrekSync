
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  CalendarDays,
  IndianRupee,
  Receipt,
  Wallet,
  Users,
} from "lucide-react";

import { createExpense } from "../api/expenses.api.js";
import { getTripById } from "../../trips/api/trips.api.js";
import { getGroupById } from "../../groups/api/groups.api.js";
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
  const userId = user?._id ?? user?.id ?? user?.userId;

  const [formData, setFormData] = useState({
    title: "",
    amount: "",
    category: "Food",
    description: "",
    paidBy: "",
    date: getTodayDate(),
  });

  const [members, setMembers] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const expensesPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/expenses`
    : "/trips";

  useEffect(() => {
    let active = true;

    async function loadMembers() {
      setLoadingMembers(true);
      setError("");

      try {
        if (!tripId) {
          throw new Error("Trip ID is missing.");
        }

        const tripResponse = await getTripById(tripId);

        if (!tripResponse?.success || !tripResponse?.data) {
          throw new Error(
            tripResponse?.message || "Unable to load trip details."
          );
        }

        const groupId =
          tripResponse.data.groupId?._id ??
          tripResponse.data.groupId?.id ??
          tripResponse.data.groupId;

        if (!groupId) {
          throw new Error("Unable to identify the trip group.");
        }

        const groupResponse = await getGroupById(groupId);
        const payload =
          groupResponse?.data?.data ??
          groupResponse?.data ??
          groupResponse;

        const group = payload?.group ?? payload;

        if (!Array.isArray(group?.members)) {
          throw new Error("Unable to load group members.");
        }

        const tripParticipantIds = new Set(
        [
          tripResponse.data.createdBy,
          ...(tripResponse.data.participantIds ?? []),
        ].map(String)
    );

        const validMembers = group.members.filter(
          (member) =>
          member.userId &&
          tripParticipantIds.has(String(member.userId))
        );

        if (active) {
          setMembers(validMembers);

          const currentUserId = String(userId ?? "");

          setParticipants(
            validMembers.map((member) => String(member.userId))
          );

          setFormData((previous) => ({
            ...previous,
            paidBy: validMembers.some(
              (member) =>
                String(member.userId) === currentUserId
            )
              ? currentUserId
              : "",
          }));
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Unable to load group members."
          );
        }
      } finally {
        if (active) {
          setLoadingMembers(false);
        }
      }
    }

    loadMembers();

    return () => {
      active = false;
    };
  }, [tripId, userId]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleParticipantChange(memberId, checked) {
    setParticipants((previous) =>
      checked
        ? [...previous, memberId]
        : previous.filter((id) => id !== memberId)
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!userId) {
      setError("Unable to retrieve your account details. Please sign in again.");
      return;
    }

    if (!tripId) {
      setError("Please select a trip before adding an expense.");
      return;
    }

    if (loadingMembers || members.length === 0) {
      setError("Group members are not available.");
      return;
    }

    if (!formData.title.trim()) {
      setError("Expense title is required.");
      return;
    }

    const amount = Number(formData.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter a valid amount greater than zero.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(formData.amount)) {
      setError("Please enter an amount with no more than two decimal places.");
      return;
    }

    if (!formData.paidBy) {
      setError("Please select who paid for this expense.");
      return;
    }

    if (!participants.includes(formData.paidBy)) {
      setError("The payer must also be included in the participants.");
      return;
    }

    if (participants.length === 0) {
      setError("Select at least one participant.");
      return;
    }

    const expenseData = {
  description: [
    formData.title.trim(),
    formData.description.trim(),
  ].filter(Boolean).join(" - "),
  amount,
  category: formData.category,
  expenseDate: formData.date,
  paidBy: formData.paidBy,
  participants,
};

    try {
      setLoading(true);

      const response = await createExpense(tripId, expenseData);

      if (response?.success === false) {
        throw new Error(
          response.message || "Unable to create expense."
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ["expenses", userId, tripId],
      });

      navigate(expensesPath, { replace: true });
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
              <p>Enter the details of your trip expense.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} aria-busy={loading}>
            <div className="add-expense-field">
              <label htmlFor="expense-title">Expense Title</label>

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
                  <IndianRupee size={15} />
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
                <label htmlFor="expense-category">Category</label>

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
              <label htmlFor="expense-paid-by">Paid By</label>

              <select
                id="expense-paid-by"
                name="paidBy"
                value={formData.paidBy}
                onChange={handleChange}
                disabled={loading || loadingMembers}
                required
              >
                <option value="">Select payer</option>

                {members.map((member) => (
                  <option
                    key={member.userId}
                    value={String(member.userId)}
                  >
                    {member.name || member.userId}
                    {String(member.userId) === String(userId)
                      ? " (You)"
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="add-expense-field">
              <label>
                <Users size={15} />
                Split expense among
              </label>

              {loadingMembers ? (
                <p className="field-hint">Loading group members...</p>
              ) : members.length === 0 ? (
                <p className="field-hint">No group members available.</p>
              ) : (
                <div className="space-y-3">
                  {members.map((member) => {
                    const memberId = String(member.userId);

                    return (
                      <label
                        key={memberId}
                        className="flex items-center gap-3"
                      >
                        <input
                          type="checkbox"
                          checked={participants.includes(memberId)}
                          disabled={loading}
                          onChange={(event) =>
                            handleParticipantChange(
                              memberId,
                              event.target.checked
                            )
                          }
                        />

                        <span>
                          {member.name || memberId}
                          {memberId === String(userId) ? " (You)" : ""}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <p className="field-hint">
                The amount will be divided equally among the selected members.
              </p>
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-date">
                <CalendarDays size={15} />
                Expense Date
              </label>

              <input
                id="expense-date"
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                disabled={loading}
              />
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-description">Description</label>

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
              <div className="add-expense-error" role="alert">
                {error}
              </div>
            )}

            <div className="add-expense-actions">
              <Link to={expensesPath} className="add-expense-cancel">
                Cancel
              </Link>

              <button
                type="submit"
                disabled={
                  loading ||
                  loadingMembers ||
                  !tripId ||
                  !userId ||
                  members.length === 0
                }
              >
                <Wallet size={17} aria-hidden="true" />
                {loading ? "Saving..." : "Save Expense"}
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
