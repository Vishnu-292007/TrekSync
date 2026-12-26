import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Compass,
  Search,
  Users,
} from "lucide-react";

import DiscoverGroupCard from "../components/DiscoverGroupCard.jsx";
import { getPublicGroups } from "../api/groups.api.js";
import "../groups.css";

function DiscoverPublicGroupsPage() {
  const [accessToken, setAccessToken] = useState("");
  const [groups, setGroups] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  async function handleDiscover(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setLoaded(false);
    setGroups([]);

    try {
      const result = await getPublicGroups(
        accessToken.trim()
      );

      const groupList = Array.isArray(result.data)
        ? result.data
        : result.data?.groups;

      if (!Array.isArray(groupList)) {
        throw new Error(
          "Unexpected response from Group Service."
        );
      }

      setGroups(groupList);
      setLoaded(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to discover public groups."
      );
    } finally {
      setLoading(false);
    }
  }

  const filteredGroups = groups.filter((group) => {
    const query = search.trim().toLowerCase();

    return (
      (group.name || "").toLowerCase().includes(query) ||
      (group.description || "")
        .toLowerCase()
        .includes(query)
    );
  });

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

        <Link className="back-link" to="/groups">
          <ArrowLeft size={15} />
          My Groups
        </Link>
      </header>

      <main className="groups-main">
        <section className="groups-hero">
          <div className="hero-copy">
            <span className="eyebrow">
              EXPLORE TOGETHER
            </span>

            <h1>
              Find your next
              <br />
              <em>travel crew.</em>
            </h1>

            <p>
              Discover public travel communities and
              connect with people who share your
              passion for adventure.
            </p>
          </div>

          <div className="hero-art" aria-hidden="true">
            <div className="art-sun" />
            <div className="art-ridge ridge-back" />
            <div className="art-ridge ridge-front" />
          </div>
        </section>

        <section className="group-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                DISCOVER COMMUNITIES
              </span>
              <h2>Public Groups</h2>
            </div>
          </div>

          <form
            className="token-panel"
            onSubmit={handleDiscover}
          >
            <div className="token-icon">
              <Users size={19} />
            </div>

            <div className="token-copy">
              <strong>Explore public groups</strong>
              <span>
                Connect using your development token.
              </span>
            </div>

            <label className="token-input-wrap">
              <span className="sr-only">
                Access Token
              </span>

              <input
                type="password"
                autoComplete="off"
                placeholder="Access token"
                value={accessToken}
                onChange={(event) =>
                  setAccessToken(event.target.value)
                }
                required
              />
            </label>

            <button
              type="submit"
              className="button button-dark"
              disabled={loading}
            >
              {loading
                ? "Discovering..."
                : "Discover Groups"}
            </button>
          </form>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {loaded && (
            <div className="token-panel">
              <Search size={19} />

              <input
                type="search"
                placeholder="Search groups..."
                aria-label="Search public groups"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>
          )}

          {loaded && filteredGroups.length === 0 && (
            <div className="empty-state">
              <Compass size={24} />

              <h3>No public groups found</h3>

              <p>
                Try a different search or create
                your own travel community.
              </p>

              <Link
                to="/groups/create"
                className="button button-primary"
              >
                Create Group
              </Link>
            </div>
          )}

          {filteredGroups.length > 0 && (
            <div className="group-grid">
              {filteredGroups.map((group) => (
                <DiscoverGroupCard
                    key={group._id ?? group.id}
                    group={group}
                    accessToken={accessToken}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="groups-footer">
        <span>TREKSYNC</span>
        <span>Go together. Go further.</span>
      </footer>
    </div>
  );
}

export default DiscoverPublicGroupsPage;
