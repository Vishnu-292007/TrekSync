import { Link } from "react-router-dom";

import {
  Compass,
  Mail,
  Plus,
  Search,
  Users,
} from "lucide-react";

import GroupCard from "../components/GroupCard.jsx";
import { scopedGroupPage, useGroups } from "../useGroups.js";

import "../groups.css";

function GroupsPage({ userId }) {
  const { data: groups = [], loading, error, loaded, reload } = useGroups("my-groups");

  return (
    <div className="groups-app">
      <div className="groups-main">
        {/* Hero Section */}
        <section className="groups-hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              FIND YOUR PEOPLE
            </span>

            <h1>
              Better trips
              <br />
              start <em>together.</em>
            </h1>

            <p>
              Bring your travel crew together, make new
              connections, and start planning the next story.
            </p>

            {/* Main Navigation Actions */}
            <div className="hero-actions">
              <Link
                className="button button-primary"
                to="/groups/create"
              >
                <Plus size={16} aria-hidden="true" />
                Create a group
              </Link>

              <Link
                className="button button-secondary"
                to="/groups/discover"
              >
                <Search size={16} aria-hidden="true" />
                Discover groups
              </Link>

              <Link
                className="button button-outline"
                to="/groups/invitations"
              >
                <Mail size={16} aria-hidden="true" />
                Invitations
              </Link>
            </div>
          </div>

          {/* Decorative Hero Illustration */}
          <div
            className="hero-art"
            aria-hidden="true"
          >
            <div className="art-sun" />
            <div className="art-ridge ridge-back" />
            <div className="art-ridge ridge-front" />
            <div className="art-path" />

            <div className="art-note note-one">
              <Users size={15} />
              good company
            </div>

            <div className="art-note note-two">
              GO WHERE YOU FEEL ALIVE
            </div>
          </div>
        </section>

        {/* My Groups Section */}
        <section
          className="group-section"
          id="my-groups"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                YOUR CORNER OF THE WORLD
              </span>

              <h2>My groups</h2>
            </div>

            <span className="section-caption">
              A little planning. A lot of memories.
            </span>
          </div>

          {loading && <p className="notice" role="status">Loading your groups…</p>}

          {/* Error Message */}
          {error && (
            <div
              className="notice notice-error"
              role="alert"
            >
              {error}
              <button className="button button-primary" type="button" onClick={reload} disabled={loading} aria-busy={loading}>Try again</button>
            </div>
          )}

          {/* Empty State */}
          {loaded && groups.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">
                <Compass size={23} />
              </div>

              <h3>
                Your next adventure needs a crew.
              </h3>

              <p>
                You haven't joined a group yet.
                Create one or discover a travel
                community.
              </p>

              <div className="form-actions">
                <Link
                  className="button button-primary"
                  to="/groups/create"
                >
                  <Plus size={17} />
                  Create your first group
                </Link>

                <Link
                  className="button button-dark"
                  to="/groups/discover"
                >
                  <Search size={17} />
                  Discover groups
                </Link>
              </div>
            </div>
          )}

          {/* Group Cards */}
          {groups.length > 0 && (
            <div className="group-grid">
              {groups.map((group) => (
                <GroupCard
                  key={group._id ?? group.id}
                  group={group}
                  userId={userId}
                />
              ))}

              {/* Create Another Group */}
              <Link
                className="new-group-card"
                to="/groups/create"
              >
                <span className="new-group-icon">
                  <Plus size={20} />
                </span>

                <strong>
                  Start another group
                </strong>

                <span>
                  There's always room for
                  one more adventure.
                </span>
              </Link>
            </div>
          )}
        </section>
      </div>

    </div>
  );
}

const GroupsPageRoute = scopedGroupPage(GroupsPage);
export default GroupsPageRoute;
