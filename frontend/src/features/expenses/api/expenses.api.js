
import api from "../../../lib/axios.js";

export async function getExpensesByTrip(tripId, accessToken) {
  const response = await api.get(
    `/api/v1/trips/${encodeURIComponent(tripId)}/expenses`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

export async function createExpense(tripId, expenseData, accessToken) {
  const response = await api.post(
    `/api/v1/trips/${encodeURIComponent(tripId)}/expenses`,
    expenseData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}
