import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  ArrowLeft,
  LogOut,
  Save,
  Settings,
  Trash2,
} from "lucide-react";

import {
  updateGroup,
  deleteGroup,
  leaveGroup,
} from "../api/groups.api.js";
import { validateGroupInput } from "../group.utils.js";
import { scopedGroupPage, useGroupAction, useGroupDetails } from "../useGroups.js";

import "../groups.css";

function GroupSettingsPage({ groupId }) {
  const navigate = useNavigate();
  const { data: group, loading, error: loadError, permissions, reload } = useGroupDetails(groupId);
  const { pending: action, error: actionError, result, submit, reset } = useGroupAction();
  const [draft, setDraft] = useState(null);
  const [validationError, setValidationError] = useState("");
  const formData = draft ?? {
    name: group?.name ?? "",
    description: group?.description ?? "",
    visibility: group?.visibility ?? "private",
    ...(permissions.isOwner && { joinPolicy: group?.joinPolicy ?? "approval" }),
    maxMembers: group?.maxMembers ?? 10,
  };
  const saving = action === "save";
  const busy = loading || Boolean(action);
  const error = loadError || validationError || actionError;
  const message = result?.message;

  function handleChange(event) {
    setDraft({ ...formData, [event.target.name]: event.target.value });
    setValidationError("");
    if (!busy) reset();
  }

  function handleUpdate(event) {
    event.preventDefault();
    const validation = validateGroupInput(formData);
    if (validation.error) return setValidationError(validation.error);
    if (validation.value.maxMembers < group.members.length) {
      return setValidationError("Capacity cannot be lower than the current member count.");
    }
    setValidationError("");
    submit("save", () => updateGroup(groupId, validation.value), () => setDraft(null));
  }

  function handleLeave() {
    if (window.confirm("Leave this group?")) {
      submit("leave", () => leaveGroup(groupId), () => navigate("/groups", { replace: true }));
    }
  }

  function handleDelete() {
    if (window.confirm(`Permanently delete "${group.name}"? This cannot be undone.`)) {
      submit("delete", () => deleteGroup(groupId), () => navigate("/groups", { replace: true }));
    }
  }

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

          {loading && <p className="notice" role="status">Loading group settings…</p>}

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {!group && !loading && <button type="button" className="button button-primary" onClick={reload} disabled={loading} aria-busy={loading}>Try again</button>}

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
                  disabled={busy}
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
                  disabled={busy}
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
                  disabled={busy}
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

                {permissions.isOwner && formData.visibility === "public" && (
                  <label className="field-label">How travellers join
                    <select name="joinPolicy" disabled={busy} value={formData.joinPolicy ?? "approval"} onChange={handleChange}>
                      <option value="approval">Request approval</option>
                      <option value="direct">Join immediately</option>
                    </select>
                  </label>
                )}

                <label
                  className="field-label"
                  htmlFor="settings-capacity"
                >
                  Maximum Members
                </label>

                <input
                  id="settings-capacity"
                  disabled={busy}
                  name="maxMembers"
                  type="number"
                  min={Math.max(2, group.members.length)}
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

            {permissions.isMember && !permissions.isOwner && <section className="members-panel">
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

const GroupSettingsPageRoute = scopedGroupPage(GroupSettingsPage);
export default GroupSettingsPageRoute;
