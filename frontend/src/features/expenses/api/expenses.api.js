import api from "../../../lib/axios.js";

export async function getExpensesByTrip(tripId) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}/expenses`
  );

  return response.data;
}

export async function createExpense(tripId, expenseData) {
  const response = await api.post(
    `/api/v1/trips/${encodeURIComponent(tripId)}/expenses`,
    expenseData
  );

  return response.data;
}

export async function updateExpense(expenseId, expenseData) {
  const response = await api.patch(
    `/api/v1/expenses/${encodeURIComponent(expenseId)}`,
    expenseData
  );

  return response.data;
}

export async function deleteExpense(expenseId) {
  const response = await api.delete(
    `/api/v1/expenses/${encodeURIComponent(expenseId)}`
  );

  return response.data;
}