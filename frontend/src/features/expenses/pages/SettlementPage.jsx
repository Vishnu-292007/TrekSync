
import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  IndianRupee,
  Wallet,
} from "lucide-react";

import "./settlement.css";

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function SettlementPage() {
  const { tripId } = useParams();
  const location = useLocation();

  const [accessToken, setAccessToken] = useState(
    location.state?.accessToken || ""
  );

  const [members, setMembers] = useState([
    { id: 1, name: "Member 1", paid: 2500, share: 1500 },
    { id: 2, name: "Member 2", paid: 1000, share: 1500 },
    { id: 3, name: "Member 3", paid: 1500, share: 2000 },
    { id: 4, name: "Member 4", paid: 1500, share: 1500 },
  ]);

  const [showDemo, setShowDemo] = useState(false);

  const totalPaid = members.reduce((sum, member) => sum + member.paid, 0);
  const totalShare = members.reduce((sum, member) => sum + member.share, 0);

  const balances = members.map((member) => ({
    ...member,
    balance: member.paid - member.share,
  }));

  const creditors = balances
    .filter((member) => member.balance > 0)
    .map((member) => ({ ...member, remaining: member.balance }));

  const debtors = balances
    .filter((member) => member.balance < 0)
    .map((member) => ({ ...member, remaining: -member.balance }));

  const transfers = [];

  let creditorIndex = 0;
  let debtorIndex = 0;

  while (
    creditorIndex < creditors.length &&
    debtorIndex < debtors.length
  ) {
    const amount = Math.min(
      creditors[creditorIndex].remaining,
      debtors[debtorIndex].remaining
    );

    if (amount > 0) {
      transfers.push({
        from: debtors[debtorIndex].name,
        to: creditors[creditorIndex].name,
        amount,
      });
    }

    creditors[creditorIndex].remaining -= amount;
    debtors[debtorIndex].remaining -= amount;

    if (creditors[creditorIndex].remaining < 0.01) {
      creditorIndex++;
    }

    if (debtors[debtorIndex].remaining < 0.01) {
      debtorIndex++;
    }
  }

  function loadDemoData(event) {
    event.preventDefault();

    if (!accessToken.trim()) {
      return;
    }

    setShowDemo(true);
  }

  return (
    <div className="settlement-app">
      <header className="settlement-nav">
        <Link to="/trips" className="settlement-brand">
          <span className="settlement-brand-mark">
            <Compass size={20} />
          </span>
          <span>TrekSync<span>.</span></span>
        </Link>

        <span className="settlement-nav-context">TRIP FINANCES</span>

        <Link
          to={`/trips/${encodeURIComponent(tripId)}/expenses`}
          state={{ accessToken }}
          className="settlement-back"
        >
          <ArrowLeft size={16} />
          Expenses
        </Link>
      </header>

      <main className="settlement-main">
        <section className="settlement-heading">
          <span className="settlement-eyebrow">
            <span />
            FAIR SHARES, HAPPY TRAVELS
          </span>

          <h1>Trip <em>settlement.</em></h1>

          <p>
            See who paid, who owes, and how to balance your
            group expenses.
          </p>
        </section>

        <section className="settlement-access-card">
          <form onSubmit={loadDemoData}>
            <label htmlFor="settlement-trip-id">Trip ID</label>
            <input
              id="settlement-trip-id"
              value={tripId || ""}
              readOnly
            />

            <label htmlFor="settlement-token">Access Token</label>
            <input
              id="settlement-token"
              type="password"
              value={accessToken}
              onChange={(event) => setAccessToken(event.target.value)}
              placeholder="Enter access token"
              required
            />

            <button type="submit">
              <Wallet size={17} />
              View settlement preview
            </button>
          </form>
        </section>

        {!showDemo ? (
          <section className="settlement-empty">
            <span><IndianRupee size={28} /></span>
            <h2>Settlement overview</h2>
            <p>
              Load the preview to see how expenses can be
              divided and settled between trip members.
            </p>
          </section>
        ) : (
          <>
            <div className="settlement-demo-note">
              Preview data only. These are sample member amounts,
              not actual trip expenses.
            </div>

            <section className="settlement-summary">
              <article>
                <span className="settlement-summary-icon">
                  <Wallet size={19} />
                </span>
                <p>Total paid</p>
                <h2>{formatAmount(totalPaid)}</h2>
              </article>

              <article>
                <span className="settlement-summary-icon">
                  <IndianRupee size={19} />
                </span>
                <p>Total shared</p>
                <h2>{formatAmount(totalShare)}</h2>
              </article>

              <article>
                <span className="settlement-summary-icon">
                  <CheckCircle2 size={19} />
                </span>
                <p>Group members</p>
                <h2>{members.length}</h2>
              </article>
            </section>

            <section className="settlement-members">
              <div className="settlement-section-heading">
                <div>
                  <span>GROUP CONTRIBUTIONS</span>
                  <h2>Member balances</h2>
                </div>
              </div>

              {balances.map((member) => (
                <article className="settlement-member" key={member.id}>
                  <div className="settlement-avatar">
                    {member.name.charAt(0)}
                  </div>

                  <div className="settlement-member-info">
                    <h3>{member.name}</h3>
                    <p>
                      Paid {formatAmount(member.paid)} ·
                      Share {formatAmount(member.share)}
                    </p>
                  </div>

                  <div className="settlement-balance">
                    <strong className={member.balance >= 0 ? "positive" : "negative"}>
                      {member.balance >= 0 ? "+" : "-"}
                      {formatAmount(Math.abs(member.balance))}
                    </strong>
                    <span>
                      {member.balance > 0
                        ? "Gets back"
                        : member.balance < 0
                          ? "Owes"
                          : "Settled"}
                    </span>
                  </div>
                </article>
              ))}
            </section>

            <section className="settlement-transfers">
              <div className="settlement-section-heading">
                <div>
                  <span>SIMPLIFIED PAYMENTS</span>
                  <h2>Suggested settlements</h2>
                </div>
              </div>

              {transfers.length === 0 ? (
                <div className="settlement-empty">
                  <CheckCircle2 size={28} />
                  <h3>Everyone is settled!</h3>
                </div>
              ) : (
                transfers.map((transfer, index) => (
                  <article className="settlement-transfer" key={index}>
                    <div className="settlement-transfer-person">
                      <ArrowUpRight size={18} />
                      <span>{transfer.from}</span>
                    </div>

                    <div className="settlement-transfer-amount">
                      <strong>{formatAmount(transfer.amount)}</strong>
                      <span>pays</span>
                    </div>

                    <div className="settlement-transfer-person">
                      <ArrowDownLeft size={18} />
                      <span>{transfer.to}</span>
                    </div>
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </main>

      <footer className="settlement-footer">
        TREKSYNC · GO TOGETHER. GO FURTHER.
      </footer>
    </div>
  );
}

export default SettlementPage;
