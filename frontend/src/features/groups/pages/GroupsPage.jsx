import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Plus, Users } from "lucide-react";

import GroupCard from "../components/GroupCard.jsx";
import { getMyGroups } from "../api/groups.api.js";
import "../groups.css";

function getGroupList(result) {
  const payload = result?.data ?? result;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.groups)) return payload.groups;
  if (Array.isArray(payload?.data)) return payload.data;
  return null;
}

function GroupsPage() {
  const [accessToken, setAccessToken] = useState("");
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function handleLoadGroups(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setLoaded(false);

    try {
      const groupList = getGroupList(await getMyGroups(accessToken.trim()));
      if (!groupList) throw new Error("The Group Service returned an unexpected response.");
      setGroups(groupList);
      setLoaded(true);
    } catch (err) {
      setGroups([]);
      setError(err.response?.data?.message || err.message || "Unable to load groups.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="groups-app">
      <header className="groups-nav">
        <Link className="groups-brand" to="/groups" aria-label="TrekSync groups home">
          <span className="brand-mark"><Compass size={20} strokeWidth={2.2} /></span>
          <span>TrekSync<span className="brand-dot">.</span></span>
        </Link>
        <span className="nav-context">YOUR TRAVEL COMMUNITY</span>
      </header>

      <main className="groups-main">
        <section className="groups-hero">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> FIND YOUR PEOPLE</span>
            <h1>Better trips<br />start <em>together.</em></h1>
            <p>Bring your travel crew together, make new connections, and start planning the next story.</p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/groups/create"><Plus size={17} /> Create a group</Link>
              <a className="text-link" href="#my-groups">Explore your groups <ArrowRight size={15} /></a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-sun" />
            <div className="art-ridge ridge-back" />
            <div className="art-ridge ridge-front" />
            <div className="art-path" />
            <div className="art-note note-one"><Users size={15} /> good company</div>
            <div className="art-note note-two">GO WHERE YOU FEEL ALIVE</div>
          </div>
        </section>

        <section className="group-section" id="my-groups">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR CORNER OF THE WORLD</span>
              <h2>My groups</h2>
            </div>
            <span className="section-caption">A little planning. A lot of memories.</span>
          </div>

          {!loaded && (
            <form className="token-panel" onSubmit={handleLoadGroups}>
              <div className="token-icon"><Users size={19} /></div>
              <div className="token-copy">
                <strong>Connect to your groups</strong>
                <span>Enter your access token to see your travel circles.</span>
              </div>
              <label className="token-input-wrap">
                <span className="sr-only">Access token</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={accessToken}
                  onChange={(event) => setAccessToken(event.target.value)}
                  placeholder="Access token"
                  required
                />
              </label>
              <button className="button button-dark" type="submit" disabled={loading}>
                {loading ? "Loading…" : "Show my groups"}<ArrowRight size={15} />
              </button>
            </form>
          )}

          {error && <div className="notice notice-error" role="alert">{error}</div>}

          {loaded && groups.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon"><Compass size={23} /></div>
              <h3>Your next adventure needs a crew.</h3>
              <p>You haven’t joined a group yet. Make one for your people or start with a new travel circle.</p>
              <Link className="button button-primary" to="/groups/create"><Plus size={17} /> Create your first group</Link>
            </div>
          )}

          {groups.length > 0 && (
            <div className="group-grid">
              {groups.map((group) => <GroupCard key={group._id ?? group.id} group={group} />)}
              <Link className="new-group-card" to="/groups/create">
                <span className="new-group-icon"><Plus size={20} /></span>
                <strong>Start another group</strong>
                <span>There’s always room for one more adventure.</span>
              </Link>
            </div>
          )}
        </section>
      </main>
      <footer className="groups-footer"><span>TREKSYNC</span><span>Go together. Go further.</span></footer>
    </div>
  );
}

export default GroupsPage;
