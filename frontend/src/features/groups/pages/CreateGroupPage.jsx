import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Compass, LockKeyhole, Users } from "lucide-react";
import { createGroup } from "../api/groups.api.js";
import SignOutButton from "../../../../../shared/auth/SignOutButton.jsx";
import "../groups.css";

function CreateGroupPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    visibility: "public",
    maxMembers: "10",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const name = formData.name.trim();
    const description = formData.description.trim();
    const maxMembers = Number(formData.maxMembers);
    if (!name || name.length > 70) {
      setError("Enter a group name between 1 and 70 characters.");
      return;
    }
    if (!description || description.length > 500) {
      setError("Enter a description between 1 and 500 characters.");
      return;
    }
    if (!Number.isInteger(maxMembers) || maxMembers < 1 || maxMembers > 500) {
      setError("Choose a whole number between 1 and 500 travellers.");
      return;
    }

    setLoading(true);
    try {
      const result = await createGroup({ ...formData, name, description, maxMembers });
      const created = result?.data ?? result;
      const id = created?._id ?? created?.id ?? created?.group?._id ?? created?.group?.id;
      navigate(id ? `/groups/${id}` : "/groups", {
        state: { groupCreated: true },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (err.response
            ? `Request failed (${err.response.status}).`
            : "Unable to connect to the Group Service."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="groups-app">
      <header className="groups-nav">
        <Link className="groups-brand" to="/groups" aria-label="TrekSync groups home">
          <span className="brand-mark"><Compass size={19} /></span>
          <span>TrekSync<span className="brand-dot">.</span></span>
        </Link>
        <Link className="nav-back" to="/groups"><ArrowLeft size={15} /> All groups</Link>
        <SignOutButton />
      </header>

      <main className="groups-main create-main">
        <div className="create-intro">
          <span className="eyebrow"><span className="eyebrow-dot" /> MAKE ROOM FOR ADVENTURE</span>
          <h1>Bring your<br /><em>people together.</em></h1>
          <p>Give your travel crew a home base for the plans, the little details, and the stories youâ€™ll bring back.</p>
        </div>

        <form className="create-form" onSubmit={handleSubmit} aria-busy={loading}>
          <div className="form-heading">
            <span className="form-heading-icon"><Users size={19} /></span>
            <div><h2>Start a travel group</h2><p>You can refine the details as your plans take shape.</p></div>
          </div>

          <label className="field-label" htmlFor="group-name">Group name</label>
          <input id="group-name" name="name" value={formData.name} onChange={handleChange} maxLength={70} placeholder="e.g. Slow roads through Kerala" autoComplete="off" required />
          <div className="field-hint">Make it easy for your people to recognise.</div>

          <label className="field-label" htmlFor="group-description">A little about this group</label>
          <textarea id="group-description" name="description" value={formData.description} onChange={handleChange} maxLength={500} rows={4} placeholder="What kind of adventures are you dreaming up?" required />

          <div className="form-row">
            <div>
              <label className="field-label" htmlFor="visibility">Who can find it?</label>
              <select id="visibility" name="visibility" value={formData.visibility} onChange={handleChange}>
                <option value="public">Public Â· open to travellers</option>
                <option value="private">Private Â· invite your people</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="max-members">Group size limit</label>
              <input id="max-members" name="maxMembers" type="number" min="1" max="500" step="1" value={formData.maxMembers} onChange={handleChange} required />
            </div>
          </div>

          <div className="visibility-note"><LockKeyhole size={16} /><span>Public groups can be discovered. Private groups are for invited members.</span></div>
          <div className="field-hint">Needed to create a group with the current API connection.</div>

          {error && <p className="notice notice-error" role="alert">{error}</p>}
          <div className="form-actions">
            <Link className="cancel-link" to="/groups">Cancel</Link>
            <button className="button button-primary" type="submit" disabled={loading}>
              {loading ? "Creating your groupâ€¦" : "Create group"}
            </button>
          </div>
        </form>
      </main>

      <footer className="groups-footer"><span>TREKSYNC</span><span>Go together. Go further.</span></footer>
    </div>
  );
}

export default CreateGroupPage;
