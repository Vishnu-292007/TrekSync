import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  IndianRupee,
  Wallet,
} from "lucide-react";

import "./settlement.css";

const DEMO_MEMBERS = [
  { id: 1, name: "Member 1", paid: 2500, share: 1500 },
  { id: 2, name: "Member 2", paid: 1000, share: 1500 },
  { id: 3, name: "Member 3", paid: 1500, share: 2000 },
  { id: 4, name: "Member 4", paid: 1500, share: 1500 },
];

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function calculateSettlement(members) {
  const balances = members.map((member) => ({
    ...member,
    balance:
      Math.round(member.paid * 100) -
      Math.round(member.share * 100),
  }));

  const totalBalance = balances.reduce(
    (sum, member) => sum + member.balance,
    0
  );

  if (totalBalance !== 0) {
    return {
      balances: [],
      transfers: [],
      error: "Total contributions and shares do not match.",
    };
  }

  const creditors = balances
    .filter((member) => member.balance > 0)
    .map((member) => ({
      ...member,
      remaining: member.balance,
    }));

  const debtors = balances
    .filter((member) => member.balance < 0)
    .map((member) => ({
      ...member,
      remaining: -member.balance,
    }));

  const transfers = [];

  let creditorIndex = 0;
  let debtorIndex = 0;

  while (
    creditorIndex < creditors.length &&
    debtorIndex < debtors.length
  ) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];

    const amount = Math.min(
      creditor.remaining,
      debtor.remaining
    );

    if (amount > 0) {
      transfers.push({
        id: `${debtor.id}-${creditor.id}`,
        from: debtor.name,
        to: creditor.name,
        amount: amount / 100,
      });
    }

    creditor.remaining -= amount;
    debtor.remaining -= amount;

    if (creditor.remaining === 0) {
      creditorIndex++;
    }

    if (debtor.remaining === 0) {
      debtorIndex++;
    }
  }

  return {
    balances: balances.map((member) => ({
      ...member,
      balance: member.balance / 100,
    })),
    transfers,
    error: "",
  };
}

function SettlementPage() {
  const { tripId } = useParams();

  const [showDemo, setShowDemo] = useState(false);

  const expensesPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/expenses`
    : "/trips";

  const totalPaid = DEMO_MEMBERS.reduce(
    (sum, member) => sum + member.paid,
    0
  );

  const totalShare = DEMO_MEMBERS.reduce(
    (sum, member) => sum + member.share,
    0
  );

  const { balances, transfers, error } =
    calculateSettlement(DEMO_MEMBERS);

  return (
    <div className="settlement-app">
      <main className="settlement-main">
        <Link
          to={expensesPath}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Expenses
        </Link>

        <section className="settlement-heading">
          <span className="settlement-eyebrow">
            <span />
            FAIR SHARES, HAPPY TRAVELS
          </span>

          <h1>
            Trip <em>settlement.</em>
          </h1>

          <p>
            Understand how shared expenses can be
            divided and balanced between group members.
          </p>
        </section>

        <div className="settlement-demo-note" role="note">
          <strong>Live settlement is not available yet.</strong>

          <p>
            Actual member balances and payment settlements
            are not connected to the backend. The preview
            below uses sample data only.
          </p>
        </div>

        {!showDemo ? (
          <section className="settlement-empty">
            <span>
              <IndianRupee
                size={28}
                aria-hidden="true"
              />
            </span>

            <h2>Settlement overview</h2>

            <p>
              Explore an example of how shared expenses
              can be balanced between trip members.
            </p>

            <button
              type="button"
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-dark"
              onClick={() => setShowDemo(true)}
            >
              <Wallet size={17} aria-hidden="true" />
              View sample settlement
            </button>
          </section>
        ) : (
          <>
            <div className="my-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-primary">
                Sample settlement preview
              </h2>

              <button
                type="button"
                className="rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5"
                onClick={() => setShowDemo(false)}
              >
                Hide preview
              </button>
            </div>

            <div className="settlement-demo-note">
              Demonstration only. These amounts do not
              represent actual trip expenses or payment
              obligations.
            </div>

            {error ? (
              <div
                className="my-4 rounded-lg border border-error p-4 text-error"
                role="alert"
              >
                {error}
              </div>
            ) : (
              <>
                <section
                  className="settlement-summary"
                  aria-label="Sample settlement summary"
                >
                  <article>
                    <span className="settlement-summary-icon">
                      <Wallet
                        size={19}
                        aria-hidden="true"
                      />
                    </span>

                    <p>Total paid</p>

                    <h2>{formatAmount(totalPaid)}</h2>
                  </article>

                  <article>
                    <span className="settlement-summary-icon">
                      <IndianRupee
                        size={19}
                        aria-hidden="true"
                      />
                    </span>

                    <p>Total shared</p>

                    <h2>{formatAmount(totalShare)}</h2>
                  </article>

                  <article>
                    <span className="settlement-summary-icon">
                      <CheckCircle2
                        size={19}
                        aria-hidden="true"
                      />
                    </span>

                    <p>Sample members</p>

                    <h2>{DEMO_MEMBERS.length}</h2>
                  </article>
                </section>

                <section className="settlement-members">
                  <div className="settlement-section-heading">
                    <div>
                      <span>GROUP CONTRIBUTIONS</span>
                      <h2>Sample member balances</h2>
                    </div>
                  </div>

                  {balances.map((member) => (
                    <article
                      className="settlement-member"
                      key={member.id}
                    >
                      <div
                        className="settlement-avatar"
                        aria-hidden="true"
                      >
                        {member.name.charAt(0)}
                      </div>

                      <div className="settlement-member-info">
                        <h3>{member.name}</h3>

                        <p>
                          Paid {formatAmount(member.paid)}
                          {" · "}
                          Share {formatAmount(member.share)}
                        </p>
                      </div>

                      <div className="settlement-balance">
                        <strong
                          className={
                            member.balance > 0
                              ? "positive"
                              : member.balance < 0
                                ? "negative"
                                : "text-muted"
                          }
                        >
                          {member.balance > 0
                            ? "+"
                            : member.balance < 0
                              ? "-"
                              : ""}

                          {formatAmount(
                            Math.abs(member.balance)
                          )}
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
                      <h2>Example suggested settlements</h2>
                    </div>
                  </div>

                  {transfers.length === 0 ? (
                    <div className="settlement-empty">
                      <CheckCircle2
                        size={28}
                        aria-hidden="true"
                      />

                      <h3>
                        All sample balances are settled.
                      </h3>
                    </div>
                  ) : (
                    transfers.map((transfer) => (
                      <article
                        className="settlement-transfer"
                        key={transfer.id}
                      >
                        <div className="settlement-transfer-person">
                          <ArrowUpRight
                            size={18}
                            aria-hidden="true"
                          />

                          <span>{transfer.from}</span>
                        </div>

                        <div className="settlement-transfer-amount">
                          <strong>
                            {formatAmount(transfer.amount)}
                          </strong>

                          <span>pays</span>
                        </div>

                        <div className="settlement-transfer-person">
                          <ArrowDownLeft
                            size={18}
                            aria-hidden="true"
                          />

                          <span>{transfer.to}</span>
                        </div>
                      </article>
                    ))
                  )}
                </section>
              </>
            )}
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