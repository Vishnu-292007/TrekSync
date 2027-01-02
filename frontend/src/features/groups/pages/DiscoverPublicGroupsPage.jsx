import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Compass,
  Search,
} from "lucide-react";

import DiscoverGroupCard from "../components/DiscoverGroupCard.jsx";
import { scopedGroupPage, useGroups } from "../useGroups.js";
import { filterPublicGroups } from "../group.utils.js";
import "../groups.css";

function DiscoverPublicGroupsPage() {
  const { data: groups = [], loading, error, loaded, reload } = useGroups("public");
  const [search, setSearch] = useState("");

  const filteredGroups = filterPublicGroups(groups, search);

  return (
    <div className="groups-app">
      <div className="groups-main">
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

          {loading && <p className="notice" role="status">Loading public groups…</p>}

          {error && (
            <div className="notice notice-error" role="alert">
              {error} <button className="button button-primary" type="button" onClick={reload} disabled={loading} aria-busy={loading}>Try again</button>
            </div>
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
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const DiscoverPublicGroupsPageRoute = scopedGroupPage(DiscoverPublicGroupsPage);
export default DiscoverPublicGroupsPageRoute;
