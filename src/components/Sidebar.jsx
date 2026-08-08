// Importing React and NavLink from react-router-dom for navigation links
import { NavLink, useNavigate } from "react-router-dom";
import { doSignOut } from "../hooks/useAuth";

const Sidebar = () => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await doSignOut();
      navigate("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="sidebar"> {/* Sidebar container */}
      <h1>GramAi</h1> {/* Title for the sidebar */}
      
      {/* Navigation link to the dashboard */}
      <NavLink to="/dashboard" className="nav-item">
        <i className="fas fa-home"></i> Home {/* Icon and text for Home */}
      </NavLink>
      
      {/* Navigation link to the interactive tools page */}
      <NavLink to="/dashboard/interactive-tools" className="nav-item">
        <i className="fas fa-tools"></i> Tools {/* Icon and text for Tools */}
      </NavLink>
      
      {/* Navigation link to the resources page */}
      <NavLink to="/dashboard/resources" className="nav-item">
        <i className="fas fa-book"></i> Resources {/* Icon and text for Resources */}
      </NavLink>

      {/* Navigation link to the games page */}
      <NavLink to="/dashboard/games" className="nav-item">
        <i className="fas fa-gamepad"></i> Games {/* Icon and text for Games */}
      </NavLink>

      {/* Navigation link to the progress page */}
      <NavLink to="/dashboard/progress" className="nav-item">
        <i className="fas fa-chart-line"></i> Progress {/* Icon and text for Progress */}
      </NavLink>

      {/* Logout button */}
      <button className="logout" onClick={handleLogout}>
        <i className="fas fa-sign-out-alt"></i> Logout
      </button>
    </div>
  );
};

// Exporting the Sidebar component for use in other parts of the application
export default Sidebar;
