import { createElement, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useAuthStore } from "../../../../shared/auth/authStore.js";
import * as api from "./api/groups.api.js";
import { getGroupsFromResponse, getGroupFromResponse, getGroupPermissions } from "./group.utils.js";

const viewer = ({ user }) => user?._id ?? user?.id ?? user?.userId;

// Drop drafts, mutation feedback and pending controls when either identity changes.
export function scopedGroupPage(Page) {
  return function GroupRoute() {
    const userId = useAuthStore(viewer);
    const { groupId } = useParams();
    if (!userId) return createElement("p", { role: "alert" }, "Please sign in again to load groups.");
    return createElement(Page, { key: JSON.stringify([userId, groupId]), userId, groupId });
  };
}

export function groupError(error) {
  if (!error) return "";
  if (error.response?.status >= 500) return "The service is temporarily unavailable. Please try again.";
  if (error.isAxiosError && !error.response) return "Could not connect. Check your connection and try again.";
  return error.response?.data?.message || error.message || "Unable to complete this request.";
}

export function groupQuery(view, userId, groupId) {
  return {
    // Share the My Groups key and array shape with TripsPage.
    queryKey: ["groups", view, userId, ...(groupId ? [groupId] : [])],
    queryFn: async ({ signal }) => {
      if (view === "detail") {
        const group = getGroupFromResponse(await api.getGroupById(groupId, signal));
        if (group._id !== groupId || !Array.isArray(group.members)) {
          throw new Error("Unexpected group details.");
        }
        return group;
      }
      const reads = {
        "my-groups": api.getMyGroups,
        public: api.getPublicGroups,
        invitations: api.getPendingInvitations,
        links: (signal) => api.listLinks(groupId, signal),
        requests: (signal) => api.getPendingJoinRequests(groupId, signal),
      };
      const records = getGroupsFromResponse(await reads[view](signal));
      if (!records) throw new Error("Unexpected Group Service response.");
      return records;
    },
    retry: false,
    staleTime: 0,
    refetchInterval: ({ state }) => {
      if (!["links", "invitations"].includes(view) || state.status !== "success") return false;
      const times = state.data.map(row => Date.parse(row.expiresAt)).filter(Number.isFinite);
      return times.length ? Math.max(5000, Math.min(...times) - Date.now() + 500) : false;
    },
    refetchOnWindowFocus: true,
  };
}

export function useGroups(view, groupId, enabled = true) {
  const userId = useAuthStore(viewer);
  const query = useQuery({ ...groupQuery(view, userId, groupId), enabled: enabled && Boolean(userId) });
  return {
    data: query.isError ? undefined : query.data,
    loaded: query.isSuccess,
    loading: query.isLoading,
    error: groupError(query.error),
    reload: () => query.refetch(),
  };
}

export function useGroupDetails(groupId) {
  const userId = useAuthStore(viewer);
  const query = useGroups("detail", groupId);
  return { ...query, permissions: getGroupPermissions(query.data, userId) };
}

export async function refreshGroups(client, userId) {
  const filters = {
    predicate: ({ queryKey: [domain, , owner] }) => domain === "groups" && owner === userId,
  };
  // Invalidate even an initial load that began before this write committed.
  await client.cancelQueries(filters);
  await Promise.all([
    client.invalidateQueries(filters),
    client.invalidateQueries({ queryKey: ["notifications"] }),
  ]);
}

export function useGroupAction() {
  const client = useQueryClient();
  const userId = useAuthStore(viewer);
  const busy = useRef(false);
  const mutation = useMutation({
    gcTime: 0,
    mutationFn: ({ perform }) => {
      if (viewer(useAuthStore.getState()) !== userId) throw new Error("Session changed.");
      return perform();
    },
    retry: false,
    networkMode: "always",
    onSettled: async (_, error) => {
      if (viewer(useAuthStore.getState()) !== userId) return;
      if (!error || [403, 404, 409, 410].includes(error.response?.status)) {
        await refreshGroups(client, userId);
      }
    },
  });

  function submit(key, perform, onSuccess) {
    if (busy.current) return;
    busy.current = true;
    mutation.mutate({ key, perform }, {
      onSuccess: (result) => {
        if (viewer(useAuthStore.getState()) === userId) onSuccess?.(result);
      },
      onSettled: () => { busy.current = false; },
    });
  }
  return {
    submit,
    pending: mutation.isPending ? mutation.variables.key : null,
    error: groupError(mutation.error),
    result: mutation.data,
    reset: mutation.reset,
  };
}
