// Import React and necessary hooks and components
import { useState } from "react";
import { Link } from "react-router-dom"; // For navigation between routes
import "../assets/styles/dashboard.css"; // Import custom styles for the dashboard
import resourcesIcon from '/assets/images/resources.png'; // Import Resources icon image
import progressIcon from '/assets/images/progress.png'; // Import Progress icon image
import toolsIcon from '/assets/images/toolkit.png'; // Import Tools icon image
import gamesIcon from '/assets/images/toolkit.png'; // Import Games icon image
import Profile from './profile'; // Import the Profile component
import { useAuth } from '../hooks/useAuth'; // Import auth hook for the logged-in user

// Define the DashboardContent functional component
const DashboardContent = () => {
  const { user, loading } = useAuth();

  // State to manage whether the profile section is open or closed
  const [isProfileOpen, setProfileOpen] = useState(false);

  // Function to toggle the visibility of the profile section
  const toggleProfile = () => {
    setProfileOpen(!isProfileOpen);
  };

  return (
    <div className="content"> {/* Main container for the dashboard content */}

      {/* Top Bar Section */}
      <div className="top-bar">
        <div className="heading">
          <h1>{loading ? "Loading..." : `Welcome back, ${user?.displayName?.split(" ")[0] || "Learner"}!`}</h1>
        </div>
        <div className="right-section">
          <div className="profile" onClick={toggleProfile}> {/* Profile icon and button */}
            <i className="fas fa-user-circle"></i> {/* User profile icon */}
            <span>Profile</span>
          </div>
        </div>
      </div>

      {/* Profile Section */}
      {isProfileOpen && <Profile onClose={() => setProfileOpen(false)} />}

      {/* Card Container */}
      <div className="card-container"> {/* Container for the feature cards */}
        <div className="card"> {/* Card for interactive tools */}
          <Link to="interactive-tools">
            <img src={toolsIcon} alt="Tools Icon" className="card-icon" /> {/* Card icon */}
            <h2>Interactive Tools</h2> {/* Card title */}
            <p>Play language games, practice conversation and pronunciation.</p> {/* Card description */}
          </Link>
        </div>
        <div className="card"> {/* Card for resources */}
          <Link to="resources">
            <img src={resourcesIcon} alt="Resources Icon" className="card-icon" /> {/* Card icon */}
            <h2>Resources</h2> {/* Card title */}
            <p>Access dictionaries, e-books, infographics, and podcasts.</p> {/* Card description */}
          </Link>
        </div>
        <div className="card"> {/* Card for progress tracking */}
          <Link to="progress">
            <img src={progressIcon} alt="Progress Icon" className="card-icon" /> {/* Card icon */}
            <h2>Progress</h2> {/* Card title */}
            <p>Track your learning journey with detailed charts.</p> {/* Card description */}
          </Link>
        </div>
        <div className="card"> {/* Card for games */}
          <Link to="games">
            <img src={gamesIcon} alt="Games Icon" className="card-icon" /> {/* Card icon */}
            <h2>Games</h2> {/* Card title */}
            <p>Play fun English games to boost your vocabulary.</p> {/* Card description */}
          </Link>
        </div>
      </div>
    </div>
  );
};

// Export the DashboardContent component for use in other parts of the application
export default DashboardContent;
