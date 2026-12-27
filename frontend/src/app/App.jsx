
import { Link } from "react-router-dom";

function App() {
  return (
    <main style={{ padding: "48px" }}>
      <h1>Welcome to TrekSync</h1>

      <p>
        Plan trips, explore destinations, and
        connect with travellers.
      </p>

      <Link to="/groups">
        Explore Travel Groups
      </Link>
    </main>
  );
}

export default App;
