import { scopedGroupPage, useGroupAction } from "../useGroups.js";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKeyhole, Users } from "lucide-react";
import { createGroup } from "../api/groups.api.js";
import { getCreatedGroupDestination, validateGroupInput } from "../group.utils.js";
import "../groups.css";

function CreateGroupPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    visibility: "public",
    joinPolicy: "approval",
    maxMembers: "10",
  });
  const { pending, error: actionError, submit, reset } = useGroupAction();
  const [validationError, setValidationError] = useState("");
  const loading = Boolean(pending);
  const error = validationError || actionError;

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    setValidationError("");
    if (!loading) reset();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const validation = validateGroupInput(formData);
    if (validation.error) return setValidationError(validation.error);
    submit("create", () => createGroup(validation.value), (result) => {
      navigate(getCreatedGroupDestination(result), { state: { groupCreated: true } });
    });
  }

  return (
    <div className="groups-app">
      <div className="groups-main create-main">
        <div className="create-intro">
          <span className="eyebrow"><span className="eyebrow-dot" /> MAKE ROOM FOR ADVENTURE</span>
          <h1>Bring your<br /><em>people together.</em></h1>
          <p>Give your travel crew a home base for the plans, the little details, and the stories you’ll bring back.</p>
        </div>

        <form className="create-form" onSubmit={handleSubmit} aria-busy={loading}>
          <div className="form-heading">
            <span className="form-heading-icon"><Users size={19} /></span>
            <div><h2>Start a travel group</h2><p>You can refine the details as your plans take shape.</p></div>
          </div>

          <label className="field-label" htmlFor="group-name">Group name</label>
          <input disabled={loading} id="group-name" name="name" value={formData.name} onChange={handleChange} maxLength={100} placeholder="e.g. Slow roads through Kerala" autoComplete="off" required />
          <div className="field-hint">Make it easy for your people to recognise.</div>

          <label className="field-label" htmlFor="group-description">About the group (optional)</label>
          <textarea disabled={loading} id="group-description" name="description" value={formData.description} onChange={handleChange} maxLength={1000} rows={4} placeholder="What kind of adventures are you dreaming up?" />

          <div className="form-row">
            <div>
              <label className="field-label" htmlFor="visibility">Who can find it?</label>
              <select disabled={loading} id="visibility" name="visibility" value={formData.visibility} onChange={handleChange}>
                <option value="public">Public · open to travellers</option>
                <option value="private">Private · invite your people</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="max-members">Group size limit</label>
              <input disabled={loading} id="max-members" name="maxMembers" type="number" min="2" max="100" step="1" value={formData.maxMembers} onChange={handleChange} required />
            </div>
          </div>

          {formData.visibility === "public" && (
            <label className="field-label">How travellers join
              <select name="joinPolicy" disabled={loading} value={formData.joinPolicy} onChange={handleChange}>
                <option value="approval">Request approval</option>
                <option value="direct">Join immediately</option>
              </select>
            </label>
          )}
          <div className="visibility-note"><LockKeyhole size={16} /><span>Public groups can be discovered. Private groups are for invited members.</span></div>

          {error && <p className="notice notice-error" role="alert">{error}</p>}
          <div className="form-actions">
            <Link className="cancel-link" to="/groups">Cancel</Link>
            <button className="button button-primary" type="submit" disabled={loading} aria-busy={loading}>
              {loading ? "Creating your group…" : "Create group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const CreateGroupPageRoute = scopedGroupPage(CreateGroupPage);
export default CreateGroupPageRoute;
