// Import Link for internal navigation
import { Link } from "react-router-dom";

// Footer component to display website footer content
const Footer = () => {
  return (
      <div className="footer"> {/* Wrapper for the footer content */}
          {/* Logo and copyright information */}
          <div className="logo">
              {/* Logo icon and company name */}
              <i className="fas fa-broadcast-tower"></i> GramAi
              <p>© {new Date().getFullYear()} GramAi, Inc. All rights reserved.</p> {/* Copyright notice */}
          </div>

          {/* Section for company-related links */}
          <div className="footer-section">
              <h3>Company</h3> {/* Section heading */}
              <ul>
                  <li><Link to="/contact">Contact</Link></li> {/* Link to Contact page */}
              </ul>
          </div>

          {/* Section for resource-related links */}
          <div className="footer-section">
              <h3>Resources</h3> {/* Section heading */}
              <ul>
                  <li><Link to="/dashboard/resources">Dictionary</Link></li> {/* Link to Dictionary */}
                  <li><Link to="/dashboard/resources/ebooksPage">E-books</Link></li> {/* Link to E-books */}
              </ul>
          </div>

          {/* Section for legal-related links */}
          <div className="footer-section">
              <h3>Legal</h3> {/* Section heading */}
              <ul>
                  <li><a href="#">Terms of Service</a></li> {/* Link to Terms of Service */}
                  <li><a href="#">Privacy Policy</a></li> {/* Link to Privacy Policy */}
              </ul>
          </div>
      </div>
  );
};

export default Footer; // Exporting Footer component for use in other parts of the application
