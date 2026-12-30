import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  IndianRupee,
  Wallet,
  RefreshCw,
} from "lucide-react";

import {
  getTripBalances,
  getTripSettlements,
  createSettlement,
  confirmSettlement,
  cancelSettlement,
} from "../api/settlement.api.js";

import { getTripById } from "../../trips/api/trips.api.js";
import { getGroupById } from "../../groups/api/groups.api.js";
import { useAuthStore } from "../../auth/store/auth.store.js";

import "./settlement.css";

function formatAmount(paise = 0) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function getResponseData(response) {
  return response?.data?.data ?? response?.data ?? response;
}

function SettlementPage() {
  const { tripId } = useParams();

  const user = useAuthStore((state) => state.user);
  const userId = String(
    user?._id ?? user?.id ?? user?.userId ?? ""
  );

  const [balances, setBalances] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const expensesPath = tripId
    ? `/trips/${encodeURIComponent(tripId)}/expenses`
    : "/trips";

  const loadData = useCallback(async () => {
    if (!tripId) {
      setError("Trip ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const tripResponse = await getTripById(tripId);

      if (!tripResponse?.success || !tripResponse?.data) {
        throw new Error(
          tripResponse?.message || "Unable to load trip details."
        );
      }

      const trip = tripResponse.data;

      const groupId =
        trip.groupId?._id ??
        trip.groupId?.id ??
        trip.groupId;

      if (!groupId) {
        throw new Error("Unable to identify the trip group.");
      }

      const groupResponse = await getGroupById(groupId);

      const groupPayload =
        groupResponse?.data?.data ??
        groupResponse?.data ??
        groupResponse;

      const group = groupPayload?.group ?? groupPayload;

      if (!Array.isArray(group?.members)) {
        throw new Error("Unable to load group members.");
      }

      const tripParticipantIds = new Set(
        [
          trip.createdBy,
          ...(trip.participantIds ?? []),
        ].map(String)
      );

      const validMembers = group.members.filter(
        (member) =>
          member.userId &&
          tripParticipantIds.has(String(member.userId))
      );

      const [balanceResponse, settlementResponse] =
        await Promise.all([
          getTripBalances(tripId),
          getTripSettlements(tripId),
        ]);

      const balanceData = getResponseData(balanceResponse);
      const settlementData = getResponseData(settlementResponse);

      if (!Array.isArray(balanceData?.balances)) {
        throw new Error("Unable to load member balances.");
      }

      const settlementList = Array.isArray(settlementData)
        ? settlementData
        : settlementData?.settlements ?? [];

      setMembers(validMembers);
      setBalances(balanceData.balances);
      setSuggestions(balanceData.suggestions ?? []);
      setSettlements(settlementList);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load settlement information."
      );
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function getMemberName(id) {
    const member = members.find(
      (item) => String(item.userId) === String(id)
    );

    return member?.name || String(id || "Unknown member");
  }

  async function handleCreateSettlement(suggestion) {
    const actionId = `create-${suggestion.fromUserId}-${suggestion.toUserId}`;

    setActionLoading(actionId);
    setError("");
    setSuccess("");

    try {
      await createSettlement(tripId, {
        toUserId: suggestion.toUserId,
        amountPaise: suggestion.amountPaise,
      });

      setSuccess("Settlement payment request created successfully.");

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to create settlement."
      );
    } finally {
      setActionLoading("");
    }
  }

  async function handleConfirmSettlement(settlementId) {
    setActionLoading(settlementId);
    setError("");
    setSuccess("");

    try {
      await confirmSettlement(settlementId);

      setSuccess("Payment confirmed successfully.");

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to confirm payment."
      );
    } finally {
      setActionLoading("");
    }
  }

  async function handleCancelSettlement(settlementId) {
    setActionLoading(settlementId);
    setError("");
    setSuccess("");

    try {
      await cancelSettlement(settlementId);

      setSuccess("Settlement cancelled successfully.");

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to cancel settlement."
      );
    } finally {
      setActionLoading("");
    }
  }

  const totalPaid = balances.reduce(
    (sum, member) => sum + member.paidPaise,
    0
  );

  const totalShared = balances.reduce(
    (sum, member) => sum + member.sharePaise,
    0
  );

  const pendingSettlements = settlements.filter(
    (item) => item.status === "pending"
  );

  const completedSettlements = settlements.filter(
    (item) => item.status === "settled"
  );

  if (loading) {
    return (
      <div className="settlement-app">
        <main className="settlement-main">
          <div className="settlement-empty">
            <RefreshCw className="mx-auto mb-3 animate-spin" size={28} />
            <h2>Loading settlement details...</h2>
            <p>Please wait while we fetch the trip balances.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="settlement-app">
      <main className="settlement-main">
        <Link
          to={expensesPath}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={17} />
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
            View actual trip expenses, member balances and
            payment settlements.
          </p>
        </section>

        <div className="my-5 flex justify-end">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {error && (
          <div
            className="my-4 rounded-lg border border-error p-4 text-error"
            role="alert"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            className="my-4 rounded-lg border border-green-500 p-4 text-green-700"
            role="status"
          >
            {success}
          </div>
        )}

        {!error && balances.length === 0 ? (
          <section className="settlement-empty">
            <IndianRupee size={28} />

            <h2>No expense balances yet</h2>

            <p>
              Add expenses to this trip to calculate member
              balances and settlement suggestions.
            </p>
          </section>
        ) : (
          <>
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

                <h2>{formatAmount(totalShared)}</h2>
              </article>

              <article>
                <span className="settlement-summary-icon">
                  <CheckCircle2 size={19} />
                </span>

                <p>Trip members</p>

                <h2>{balances.length}</h2>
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
                <article
                  className="settlement-member"
                  key={member.userId}
                >
                  <div className="settlement-avatar">
                    {getMemberName(member.userId)
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="settlement-member-info">
                    <h3>{getMemberName(member.userId)}</h3>

                    <p>
                      Paid {formatAmount(member.paidPaise)}
                      {" · "}
                      Share {formatAmount(member.sharePaise)}
                    </p>

                    <p>
                      Pending outgoing:{" "}
                      {formatAmount(member.pendingOutgoingPaise)}
                    </p>

                    <p>
                      Pending incoming:{" "}
                      {formatAmount(member.pendingIncomingPaise)}
                    </p>
                  </div>

                  <div className="settlement-balance">
                    <strong
                      className={
                        member.shouldReceivePaise > 0
                          ? "positive"
                          : member.owesPaise > 0
                            ? "negative"
                            : "text-muted"
                      }
                    >
                      {member.shouldReceivePaise > 0
                        ? "+"
                        : member.owesPaise > 0
                          ? "-"
                          : ""}

                      {formatAmount(
                        member.shouldReceivePaise ||
                          member.owesPaise
                      )}
                    </strong>

                    <span>
                      {member.shouldReceivePaise > 0
                        ? "Should receive"
                        : member.owesPaise > 0
                          ? "Owes"
                          : "Balanced"}
                    </span>
                  </div>
                </article>
              ))}
            </section>

            <section className="settlement-transfers">
              <div className="settlement-section-heading">
                <div>
                  <span>PAYMENT SUGGESTIONS</span>
                  <h2>Suggested settlements</h2>
                </div>
              </div>

              {suggestions.length === 0 ? (
                <div className="settlement-empty">
                  <CheckCircle2 size={28} />

                  <h3>No outstanding balances.</h3>

                  <p>All trip expenses are currently balanced.</p>
                </div>
              ) : (
                suggestions.map((suggestion, index) => {
                  const isMyPayment =
                    String(suggestion.fromUserId) === userId;

                  const actionId =
                    `create-${suggestion.fromUserId}-${suggestion.toUserId}`;

                  return (
                    <article
                      className="settlement-transfer"
                      key={actionId}
                    >
                      <div className="settlement-transfer-person">
                        <ArrowUpRight size={18} />

                        <span>
                          {getMemberName(suggestion.fromUserId)}
                        </span>
                      </div>

                      <div className="settlement-transfer-amount">
                        <strong>
                          {formatAmount(suggestion.amountPaise)}
                        </strong>

                        <span>pays</span>
                      </div>

                      <div className="settlement-transfer-person">
                        <ArrowDownLeft size={18} />

                        <span>
                          {getMemberName(suggestion.toUserId)}
                        </span>
                      </div>

                      {isMyPayment && (
                        <button
                          type="button"
                          disabled={Boolean(actionLoading)}
                          onClick={() =>
                            handleCreateSettlement(suggestion)
                          }
                          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {actionLoading === actionId
                            ? "Creating..."
                            : "Record payment"}
                        </button>
                      )}
                    </article>
                  );
                })
              )}
            </section>

            <section className="settlement-transfers">
              <div className="settlement-section-heading">
                <div>
                  <span>PAYMENT TRACKING</span>
                  <h2>Pending settlements</h2>
                </div>
              </div>

              {pendingSettlements.length === 0 ? (
                <div className="settlement-empty">
                  <p>No pending payments.</p>
                </div>
              ) : (
                pendingSettlements.map((item) => (
                  <article
                    className="settlement-transfer"
                    key={item._id}
                  >
                    <div className="settlement-transfer-person">
                      <span>
                        {getMemberName(item.fromUserId)}
                      </span>
                    </div>

                    <div className="settlement-transfer-amount">
                      <strong>
                        {formatAmount(item.amountPaise)}
                      </strong>

                      <span>pays</span>
                    </div>

                    <div className="settlement-transfer-person">
                      <span>
                        {getMemberName(item.toUserId)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {String(item.toUserId) === userId && (
                        <button
                          type="button"
                          disabled={Boolean(actionLoading)}
                          onClick={() =>
                            handleConfirmSettlement(item._id)
                          }
                          className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {actionLoading === item._id
                            ? "Processing..."
                            : "Confirm received"}
                        </button>
                      )}

                      {String(item.fromUserId) === userId && (
                        <button
                          type="button"
                          disabled={Boolean(actionLoading)}
                          onClick={() =>
                            handleCancelSettlement(item._id)
                          }
                          className="rounded-lg border border-error px-3 py-2 text-sm font-semibold text-error disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>

            <section className="settlement-transfers">
              <div className="settlement-section-heading">
                <div>
                  <span>PAYMENT HISTORY</span>
                  <h2>Completed settlements</h2>
                </div>
              </div>

              {completedSettlements.length === 0 ? (
                <div className="settlement-empty">
                  <p>No completed settlements yet.</p>
                </div>
              ) : (
                completedSettlements.map((item) => (
                  <article
                    className="settlement-transfer"
                    key={item._id}
                  >
                    <div className="settlement-transfer-person">
                      <CheckCircle2 size={18} />

                      <span>
                        {getMemberName(item.fromUserId)}
                      </span>
                    </div>

                    <div className="settlement-transfer-amount">
                      <strong>
                        {formatAmount(item.amountPaise)}
                      </strong>

                      <span>paid to</span>
                    </div>

                    <div className="settlement-transfer-person">
                      <span>
                        {getMemberName(item.toUserId)}
                      </span>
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