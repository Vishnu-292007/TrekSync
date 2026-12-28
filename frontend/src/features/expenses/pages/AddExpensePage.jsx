
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Compass,
  IndianRupee,
  Receipt,
  Wallet,
} from "lucide-react";

import { createExpense } from "../api/expenses.api.js";
import "./add-expense.css";

function AddExpensePage() {
  const { tripId: routeTripId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [tripId, setTripId] = useState(routeTripId || "");
  const [accessToken, setAccessToken] = useState(
    location.state?.accessToken || ""
  );

  const [formData, setFormData] = useState({
    title: "",
    amount: "",
    category: "Food",
    description: "",
    paidBy: "",
    date: new Date().toISOString().slice(0, 10),
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!tripId.trim() || !accessToken.trim()) {
      setError("Trip ID and access token are required.");
      return;
    }

    if (Number(formData.amount) <= 0) {
      setError("Please enter an amount greater than zero.");
      return;
    }

    const expenseData = {
      title: formData.title.trim(),
      amount: Number(formData.amount),
      category: formData.category,
      description: formData.description.trim(),
      paidBy: formData.paidBy.trim(),
      date: new Date(`${formData.date}T00:00:00`).toISOString(),
    };

    setLoading(true);

    try {
      await createExpense(tripId.trim(), expenseData, accessToken.trim());

      navigate(`/trips/${encodeURIComponent(tripId)}/expenses`, {
        state: { accessToken: accessToken.trim() },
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
      <header className="add-expense-nav">
        <Link to="/trips" className="add-expense-brand">
          <span className="add-expense-brand-mark">
            <Compass size={20} />
          </span>
          <span>TrekSync<span>.</span></span>
        </Link>

        <span className="add-expense-nav-context">TRIP FINANCES</span>

        <Link
          to={`/trips/${encodeURIComponent(tripId)}/expenses`}
          state={{ accessToken }}
          className="add-expense-back"
        >
          <ArrowLeft size={16} />
          Expenses
        </Link>
      </header>

      <main className="add-expense-main">
        <section className="add-expense-heading">
          <span className="add-expense-eyebrow">
            <span />
            TRACK EVERY CONTRIBUTION
          </span>

          <h1>Add an <em>expense.</em></h1>

          <p>
            Record shared spending and keep everyone on the same page.
          </p>
        </section>

        <section className="add-expense-card">
          <div className="add-expense-card-heading">
            <span className="add-expense-icon">
              <Receipt size={23} />
            </span>
            <div>
              <h2>Expense information</h2>
              <p>Enter the details of your trip expense.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="add-expense-field">
              <label htmlFor="add-expense-trip">Trip ID</label>
              <input
                id="add-expense-trip"
                value={tripId}
                onChange={(event) => setTripId(event.target.value)}
                placeholder="Enter trip ID"
                required
              />
            </div>

            <div className="add-expense-field">
              <label htmlFor="add-expense-token">Access Token</label>
              <input
                id="add-expense-token"
                type="password"
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                placeholder="Enter access token"
                autoComplete="off"
                required
              />
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-title">Expense Title</label>
              <input
                id="expense-title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Lunch, Hotel booking"
                maxLength={100}
                required
              />
            </div>

            <div className="add-expense-form-row">
              <div className="add-expense-field">
                <label htmlFor="expense-amount">
                  <IndianRupee size={15} /> Amount (₹)
                </label>
                <input
                  id="expense-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={formData.amount}
                  onChange={handleChange}
                  placeholder="Enter amount"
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
              <input
                id="expense-paid-by"
                name="paidBy"
                value={formData.paidBy}
                onChange={handleChange}
                placeholder="Enter payer name or user ID"
                required
              />
            </div>

            <div className="add-expense-field">
              <label htmlFor="expense-date">
                <CalendarDays size={15} /> Expense Date
              </label>
              <input
                id="expense-date"
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                required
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
              />
            </div>

            {error && (
              <div className="add-expense-error" role="alert">
                {error}
              </div>
            )}

            <div className="add-expense-actions">
              <Link
                to={`/trips/${encodeURIComponent(tripId)}/expenses`}
                state={{ accessToken }}
                className="add-expense-cancel"
              >
                Cancel
              </Link>

              <button type="submit" disabled={loading}>
                <Wallet size={17} />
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
