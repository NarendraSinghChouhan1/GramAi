// Import necessary dependencies
import { NavLink } from 'react-router-dom'; // Import NavLink for navigation with active state management

// Header component for displaying the app's navigation bar
const Header = () => {
  return (
    <header className="header"> {/* Header container for styling */}
      {/* Logo section of the header */}
      <div className="logo">
        <i className="fas fa-broadcast-tower"></i> {/* Icon representing the app */}
        GramAi {/* App name displayed beside the logo */}
      </div>

      {/* Navigation bar with links */}
      <nav>
        {/* Navigation links using NavLink for route-based navigation */}
        <NavLink to="/" className={({ isActive }) => (isActive ? "active" : "")}>Home</NavLink> {/* Link to the Home page */}
        <NavLink to="/contact" className={({ isActive }) => (isActive ? "active" : "")}>Contact</NavLink> {/* Link to the Contact page */}

        {/* Special "Join Now" button styled differently */}
        <NavLink className="join-now" to="/login">
          Join Now {/* Link to the Login page for user sign-in or sign-up */}
        </NavLink>
      </nav>
    </header>
  );
};

// Export the Header component for use in other parts of the application
export default Header;
