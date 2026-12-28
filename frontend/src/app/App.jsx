import LandingHeader from "../components/landing/LandingHeader.jsx";
import LandingHero from "../components/landing/LandingHero.jsx";
import FeaturedDestinations from "../components/landing/FeaturedDestinations.jsx";
import HowItWorks from "../components/landing/HowItWorks.jsx";
import GroupCollaboration from "../components/landing/GroupCollaboration.jsx";
import CommunitySection from "../components/landing/CommunitySection.jsx";
import LandingFooter from "../components/landing/LandingFooter.jsx";

function App() {
  return (
    <div className="min-h-dvh bg-cream">
      <LandingHeader />

      <main>
        <LandingHero />

        <FeaturedDestinations />

        <HowItWorks />

        <GroupCollaboration />

        <CommunitySection />
      </main>

      <LandingFooter />
    </div>
  );
}

export default App;