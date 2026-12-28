
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  ArrowLeft,  LogOut,
  Save,
  Settings,
  Trash2,
} from "lucide-react";

import {
  getGroupById,
  updateGroup,
  deleteGroup,
  leaveGroup,
} from "../api/groups.api.js";
import { useAuthStore } from "../../../../../shared/auth/authStore.js";
import { getGroupPermissions, validateGroupInput } from "../group.utils.js";

import "../groups.css";

function GroupSettingsPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [group, setGroup] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    visibility: "private",
    maxMembers: 10,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestInFlight = useRef(false);
  const savingInFlight = useRef(false);
  const actionInFlight = useRef(false);

  function extractGroup(result) {
    const payload =
      result?.data?.data ?? result?.data ?? result;

    const value = payload?.group ?? payload;

    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !value._id
    ) {
      throw new Error("Unexpected Group Service response.");
    }

    return value;
  }

  function populateForm(value) {
    setFormData({
      name: value.name ?? "",
      description: value.description ?? "",
      visibility: value.visibility ?? "private",
      maxMembers: value.maxMembers ?? 10,
    });
  }

  function getErrorMessage(err, fallback) {
    return (
      err.response?.data?.message ||
      err.message ||
      fallback
    );
  }

  const handleLoad = useCallback(async (retry = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (retry) {
      setLoading(true);
      setError("");
      setMessage("");
      setGroup(null);
    }

    try {
      const result = await getGroupById(groupId);

      const value = extractGroup(result);

      setGroup(value);
      populateForm(value);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load group settings.")
      );
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) handleLoad(); });
    return () => { active = false; };
  }, [handleLoad]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleUpdate(event) {
    event.preventDefault();
    if (savingInFlight.current) return;

    setError("");
    setMessage("");

    const validation = validateGroupInput(formData, { editing: true });
    if (validation.error) {
      setError(validation.error);
      return;
    }

    const { name, description, maxMembers } = validation.value;
    if (maxMembers < (group.members?.length ?? 0)) {
      setError(
        "Maximum members cannot be lower than the current member count."
      );
      return;
    }

    savingInFlight.current = true;
    setSaving(true);

    try {
      const result = await updateGroup(groupId, {
          name,
          description,
          visibility: formData.visibility,
          maxMembers,
        });

      const updatedGroup = extractGroup(result);

      setGroup(updatedGroup);
      populateForm(updatedGroup);

      setMessage("Group settings updated successfully.");
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to update group.")
      );
    } finally {
      savingInFlight.current = false;
      setSaving(false);
    }
  }

  async function handleLeave() {
    if (actionInFlight.current) return;
    const confirmed = window.confirm(
      "Are you sure you want to leave this group?"
    );

    if (!confirmed) return;

    actionInFlight.current = true;
    setAction("leave");
    setError("");
    setMessage("");

    try {
      await leaveGroup(groupId);

      navigate("/groups", { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to leave group.")
      );
    } finally {
      actionInFlight.current = false;
      setAction("");
    }
  }

  async function handleDelete() {
    if (actionInFlight.current) return;
    const confirmed = window.confirm(
      `Permanently delete "${group.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    actionInFlight.current = true;
    setAction("delete");
    setError("");
    setMessage("");

    try {
      await deleteGroup(groupId);

      navigate("/groups", { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to delete group.")
      );
    } finally {
      actionInFlight.current = false;
      setAction("");
    }
  }

  const busy = loading || saving || Boolean(action);
  const userId = user?._id ?? user?.id ?? user?.userId;
  const permissions = getGroupPermissions(group, userId);

  return (
    <div className="groups-app">
<div className="detail-main">
        <div className="detail-kicker">
          <Link to={`/groups/${groupId}`}>
            <ArrowLeft size={14} />
            Group details
          </Link>

          <span>GROUP MANAGEMENT</span>
        </div>

        <section className="members-panel">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                MANAGE YOUR ADVENTURE
              </span>
              <h1>Group Settings</h1>
              <p>
                Update group information and manage
                your membership.
              </p>
            </div>

            <Settings size={25} />
          </div>

          {loading && <p className="notice" role="status">Loading group settingsâ€¦</p>}

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {!group && !loading && <button type="button" className="button button-primary" onClick={() => handleLoad(true)} disabled={loading} aria-busy={loading}>Try again</button>}

          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
        </section>

          {group && (
          <>
            <section className="members-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    GROUP INFORMATION
                  </span>
                  <h2>{permissions.isAdmin ? "Edit Group" : "Group Information"}</h2>
                </div>
              </div>

              {permissions.isAdmin ? <form
                className="create-form"
                onSubmit={handleUpdate}
                aria-busy={saving}
              >
                <label
                  className="field-label"
                  htmlFor="settings-name"
                >
                  Group Name
                </label>

                <input
                  id="settings-name"
                  name="name"
                  type="text"
                  value={formData.name}
                  onChange={handleChange}
                  maxLength={100}
                  required
                />

                <label
                  className="field-label"
                  htmlFor="settings-description"
                >
                  Description
                </label>

                <textarea
                  id="settings-description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  maxLength={1000}
                  rows={4}
                />

                <label
                  className="field-label"
                  htmlFor="settings-visibility"
                >
                  Visibility
                </label>

                <select
                  id="settings-visibility"
                  name="visibility"
                  value={formData.visibility}
                  onChange={handleChange}
                >
                  <option value="public">
                    Public
                  </option>
                  <option value="private">
                    Private
                  </option>
                </select>

                <label
                  className="field-label"
                  htmlFor="settings-capacity"
                >
                  Maximum Members
                </label>

                <input
                  id="settings-capacity"
                  name="maxMembers"
                  type="number"
                  min={2}
                  max={100}
                  step={1}
                  value={formData.maxMembers}
                  onChange={handleChange}
                  required
                />

                <p className="field-hint">
                  Current members:{" "}
                  {group.members?.length ?? 0}.
                  Capacity must be between 2 and 100.
                </p>

                <div className="form-actions">
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={busy}
                    aria-busy={saving}
                  >
                    <Save size={16} />
                    {saving
                      ? "Saving Changes..."
                      : "Save Changes"}
                  </button>
                </div>
              </form> : <p className="notice" role="status">Only group admins and the owner can update group information.</p>}
            </section>

            {!permissions.isOwner && <section className="members-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    MEMBERSHIP
                  </span>
                  <h2>Leave Group</h2>
                </div>
              </div>

              <p>
                Leave this travel group and remove
                your membership. Group owners must
                transfer ownership before leaving.
              </p>

              <div className="form-actions">
                <button
                  type="button"
                  className="button button-dark"
                  onClick={handleLeave}
                  disabled={busy}
                  aria-busy={action === "leave"}
                >
                  <LogOut size={16} />
                  {action === "leave"
                    ? "Leaving..."
                    : "Leave Group"}
                </button>
              </div>
            </section>}

            {permissions.isOwner && <section className="members-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    DANGER ZONE
                  </span>
                  <h2>Delete Group</h2>
                </div>
              </div>

              <p>
                Permanently delete this group.
                This action is available only to
                the group owner and cannot be undone.
              </p>

              <div className="form-actions">
                <button
                  type="button"
                  className="button button-danger"
                  onClick={handleDelete}
                  disabled={busy}
                  aria-busy={action === "delete"}
                >
                  <Trash2 size={16} />
                  {action === "delete"
                    ? "Deleting..."
                    : "Delete Group"}
                </button>
              </div>
            </section>}
          </>
        )}
      </div>
</div>
  );
}

export default GroupSettingsPage;
