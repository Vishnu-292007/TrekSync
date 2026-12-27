import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Compass,
  Plus,
  Receipt,
  Wallet,
} from "lucide-react";

import { getExpensesByTrip } from "../api/expenses.api.js";
import "./expenses.css";

function getExpenseList(result) {
  const data = result?.data ?? result;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.expenses)) return data.expenses;
  if (Array.isArray(data?.data)) return data.data;

  return [];
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function ExpensesPage() {
  const { tripId: routeTripId } = useParams();
  const location = useLocation();

  const [tripId, setTripId] = useState(routeTripId || "");
  const [accessToken, setAccessToken] = useState(
    location.state?.accessToken || ""
  );

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function handleLoadExpenses(event) {
    event.preventDefault();
    setError("");

    if (!tripId.trim() || !accessToken.trim()) {
      setError("Trip ID and access token are required.");
      return;
    }

    setLoading(true);

    try {
      const result = await getExpensesByTrip(
        tripId.trim(),
        accessToken.trim()
      );

      setExpenses(getExpenseList(result));
      setLoaded(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load expenses."
      );
      setExpenses([]);
      setLoaded(false);
    } finally {
      setLoading(false);
    }
  }

  const totalAmount = expenses.reduce(
    (total, expense) =>
      total + (Number(expense.amount) || 0),
    0
  );

  const paidAmount = expenses.reduce(
    (total, expense) =>
      total +
      (expense.status === "paid"
        ? Number(expense.amount) || 0
        : 0),
    0
  );

  const pendingAmount = Math.max(totalAmount - paidAmount, 0);

  return (
    <div className="expenses-app">
      <header className="expenses-nav">
        <Link to="/trips" className="expenses-brand">
          <span className="expenses-brand-mark">
            <Compass size={20} />
          </span>
          <span>TrekSync<span>.</span></span>
        </Link>

        <span className="expenses-nav-context">TRIP FINANCES</span>

        <Link
          to={`/trips/${encodeURIComponent(tripId)}`}
          state={{ accessToken }}
          className="expenses-back"
        >
          <ArrowLeft size={16} />
          Trip details
        </Link>
      </header>

      <main className="expenses-main">
        <section className="expenses-heading">
          <span className="expenses-eyebrow">
            <span />
            KEEP TRACK TOGETHER
          </span>

          <h1>Trip <em>expenses.</em></h1>

          <p>
            Every shared expense, all in one place. Keep your
            group spending organised and transparent.
          </p>
        </section>

        <section className="expenses-access-card">
          <div className="expenses-access-title">
            <Receipt size={21} />
            <div>
              <h2>Find trip expenses</h2>
              <p>Enter your trip details to view the expense list.</p>
            </div>
          </div>

          <form onSubmit={handleLoadExpenses}>
            <div className="expenses-input-grid">
              <div className="expenses-field">
                <label htmlFor="expenses-trip-id">Trip ID</label>
                <input
                  id="expenses-trip-id"
                  value={tripId}
                  onChange={(event) => setTripId(event.target.value)}
                  placeholder="Enter trip ID"
                  required
                />
              </div>

              <div className="expenses-field">
                <label htmlFor="expenses-token">Access Token</label>
                <input
                  id="expenses-token"
                  type="password"
                  value={accessToken}
                  onChange={(event) => setAccessToken(event.target.value)}
                  placeholder="Enter access token"
                  autoComplete="off"
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={loading}>
              <Wallet size={17} />
              {loading ? "Loading..." : "View Expenses"}
            </button>
          </form>
        </section>

        {error && (
          <div className="expenses-error" role="alert">
            {error}
          </div>
        )}

        {loaded && (
          <>
            <section className="expenses-summary">
              <article className="expenses-summary-card expenses-total">
                <span className="expenses-summary-icon">
                  <Wallet size={19} />
                </span>
                <p>Total expenses</p>
                <h2>{formatAmount(totalAmount)}</h2>
              </article>

              <article className="expenses-summary-card">
                <span className="expenses-summary-icon">
                  <Receipt size={19} />
                </span>
                <p>Paid amount</p>
                <h2>{formatAmount(paidAmount)}</h2>
              </article>

              <article className="expenses-summary-card">
                <span className="expenses-summary-icon">
                  <CalendarDays size={19} />
                </span>
                <p>Pending amount</p>
                <h2>{formatAmount(pendingAmount)}</h2>
              </article>
            </section>

            <section className="expenses-list-section">
              <div className="expenses-list-heading">
                <div>
                  <span className="expenses-section-label">
                    YOUR TRIP SPENDING
                  </span>
                  <h2>All expenses</h2>
                  <p>{expenses.length} expense(s) recorded</p>
                </div>

                <Link
                  to={`/trips/${encodeURIComponent(tripId)}/expenses/create`}
                  state={{ accessToken }}
                  className="expenses-add-button"
                >
                  <Plus size={17} />
                  Add expense
                </Link>
              </div>

              {expenses.length === 0 ? (
                <div className="expenses-empty">
                  <span className="expenses-empty-icon">
                    <Receipt size={27} />
                  </span>
                  <h3>No expenses yet</h3>
                  <p>
                    Start tracking your trip spending by adding
                    your first expense.
                  </p>
                  <Link
                    to={`/trips/${encodeURIComponent(tripId)}/expenses/create`}
                    state={{ accessToken }}
                  >
                    Add your first expense
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
              ) : (
                <div className="expenses-list">
                  {expenses.map((expense, index) => (
                    <article
                      className="expense-item"
                      key={expense._id || expense.id || index}
                    >
                      <span className="expense-item-icon">
                        <Receipt size={20} />
                      </span>

                      <div className="expense-item-details">
                        <h3>{expense.title || expense.description || "Trip expense"}</h3>
                        <p>
                          Paid by {expense.paidBy?.name ||
                            expense.paidByName ||
                            expense.payer ||
                            "Group member"}
                        </p>
                        <span>
                          {expense.createdAt
                            ? new Date(expense.createdAt).toLocaleDateString()
                            : expense.date
                              ? new Date(expense.date).toLocaleDateString()
                              : "Date not available"}
                        </span>
                      </div>

                      <div className="expense-item-amount">
                        <strong>{formatAmount(expense.amount)}</strong>
                        <span className={expense.status === "paid" ? "paid" : "pending"}>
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