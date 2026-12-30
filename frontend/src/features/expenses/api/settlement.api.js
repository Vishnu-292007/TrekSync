
import api from "../../../lib/axios.js";

export async function getTripBalances(tripId) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}/balances`
  );

  return response.data;
}

export async function getTripSettlements(tripId) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}/settlements`
  );

  return response.data;
}

export async function createSettlement(tripId, settlementData) {
  const response = await api.post(
    `/api/v1/trips/${encodeURIComponent(tripId)}/settlements`,
    settlementData
  );

  return response.data;
}

export async function confirmSettlement(settlementId) {
  const response = await api.patch(
    `/api/v1/settlements/${encodeURIComponent(settlementId)}/confirm`
  );

  return response.data;
}

export async function cancelSettlement(settlementId) {
  const response = await api.patch(
    `/api/v1/settlements/${encodeURIComponent(settlementId)}/cancel`
  );

  return response.data;
}
