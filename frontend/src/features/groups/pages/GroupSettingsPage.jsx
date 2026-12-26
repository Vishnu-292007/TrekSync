
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  ArrowLeft,
  Compass,
  LogOut,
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

import "../groups.css";

function GroupSettingsPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();

  const [accessToken, setAccessToken] = useState("");
  const [group, setGroup] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    visibility: "private",
    maxMembers: 10,
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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

  async function handleLoad(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");
    setGroup(null);

    try {
      const result = await getGroupById(
        groupId,
        accessToken.trim()
      );

      const value = extractGroup(result);

      setGroup(value);
      populateForm(value);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load group settings.")
      );
    } finally {
      setLoading(false);
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleUpdate(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const name = formData.name.trim();
    const description = formData.description.trim();
    const maxMembers = Number(formData.maxMembers);

    if (!name || name.length > 100) {
      setError("Group name must be 1–100 characters.");
      return;
    }

    if (description.length > 1000) {
      setError("Description cannot exceed 1000 characters.");
      return;
    }

    if (
      !Number.isInteger(maxMembers) ||
      maxMembers < 2 ||
      maxMembers > 100
    ) {
      setError("Maximum members must be between 2 and 100.");
      return;
    }

    if (maxMembers < (group.members?.length ?? 0)) {
      setError(
        "Maximum members cannot be lower than the current member count."
      );
      return;
    }

    setSaving(true);

    try {
      const result = await updateGroup(
        groupId,
        {
          name,
          description,
          visibility: formData.visibility,
          maxMembers,
        },
        accessToken.trim()
      );

      const updatedGroup = extractGroup(result);

      setGroup(updatedGroup);
      populateForm(updatedGroup);

      setMessage("Group settings updated successfully.");
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to update group.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLeave() {
    const confirmed = window.confirm(
      "Are you sure you want to leave this group?"
    );

    if (!confirmed) return;

    setAction("leave");
    setError("");
    setMessage("");

    try {
      await leaveGroup(groupId, accessToken.trim());

      navigate("/groups", { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to leave group.")
      );
    } finally {
      setAction("");
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Permanently delete "${group.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setAction("delete");
    setError("");
    setMessage("");

    try {
      await deleteGroup(groupId, accessToken.trim());

      navigate("/groups", { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to delete group.")
      );
    } finally {
      setAction("");
    }
  }

  const busy = loading || saving || Boolean(action);

  return (
    <div className="groups-app">
      <header className="groups-nav">
        <Link className="groups-brand" to="/groups">
          <span className="brand-mark">
            <Compass size={20} />
          </span>
          <span>
            TrekSync<span className="brand-dot">.</span>
          </span>
        </Link>

        <Link
          className="back-link"
          to={`/groups/${groupId}`}
        >
          <ArrowLeft size={15} />
          Back to group
        </Link>
      </header>

      <main className="detail-main">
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

          <form
            className="detail-token-form"
            onSubmit={handleLoad}
          >
            <label htmlFor="settings-token">
              Development Access Token
            </label>

            <input
              id="settings-token"
              type="password"
              autoComplete="off"
              value={accessToken}
              onChange={(event) =>
                setAccessToken(event.target.value)
              }
              placeholder="Enter your access token"
              required
            />

            <button
              type="submit"
              className="button button-dark"
              disabled={busy}
            >
              {loading ? "Loading..." : "Load Settings"}
            </button>
          </form>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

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
                  <h2>Edit Group</h2>
                </div>
              </div>

              <form
                className="create-form"
                onSubmit={handleUpdate}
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
                  >
                    <Save size={16} />
                    {saving
                      ? "Saving Changes..."
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            </section>

            <section className="members-panel">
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
                >
                  <LogOut size={16} />
                  {action === "leave"
                    ? "Leaving..."
                    : "Leave Group"}
                </button>
              </div>
            </section>

            <section className="members-panel">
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
                  className="button button-dark"
                  onClick={handleDelete}
                  disabled={busy}
                >
                  <Trash2 size={16} />
                  {action === "delete"
                    ? "Deleting..."
                    : "Delete Group"}
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="groups-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default GroupSettingsPage;
