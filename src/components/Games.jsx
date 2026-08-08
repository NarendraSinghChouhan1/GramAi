// Import necessary dependencies
import { useState } from "react";
import { Routes, Route, Link } from "react-router-dom";
import Profile from "./profile";
import WordScramble from "./games/WordScramble";
import WordMatch from "./games/WordMatch";
import Hangman from "./games/Hangman";
import VocabularyQuiz from "./games/VocabularyQuiz";

// Games component - main container for the games section
const Games = () => {
  const [isProfileOpen, setProfileOpen] = useState(false);

  // Toggle the profile panel visibility
  const toggleProfile = () => {
    setProfileOpen(!isProfileOpen);
  };

  return (
    <div className="content">
      {/* Top Bar */}
      <div className="top-bar">
        <div className="heading">
          <h1>Learn from the best</h1>
        </div>
        <div className="right-section">
          <div className="profile" onClick={toggleProfile}>
            <i className="fas fa-user-circle"></i>
            <span>Profile</span>
          </div>
        </div>
      </div>

      {/* Profile Section */}
      {isProfileOpen && <Profile onClose={() => setProfileOpen(false)} />}

      {/* Routes and Card Container */}
      <Routes>
        {/* Default route rendering the game cards */}
        <Route
          path="/"
          element={
            <div className="games-container">
              <h2 className="games-title">Play &amp; Learn English</h2>
              <p className="games-subtitle">
                Sharpen your vocabulary, spelling, and grammar with these fun interactive games.
              </p>
              <div className="interactive-card-container games-card-grid">
                <Link to="word-scramble" className="card">
                  <i className="fas fa-font game-card-icon"></i>
                  <h2>Word Scramble</h2>
                  <p>Unscramble the letters to form the correct word.</p>
                </Link>
                <Link to="word-match" className="card">
                  <i className="fas fa-link game-card-icon"></i>
                  <h2>Word Match</h2>
                  <p>Match words with their synonyms and opposites.</p>
                </Link>
                <Link to="hangman" className="card">
                  <i className="fas fa-child game-card-icon"></i>
                  <h2>Hangman</h2>
                  <p>Guess the hidden word before the man is hung.</p>
                </Link>
                <Link to="vocabulary-quiz" className="card">
                  <i className="fas fa-question-circle game-card-icon"></i>
                  <h2>Vocabulary Quiz</h2>
                  <p>Test your word knowledge with quick quizzes.</p>
                </Link>
              </div>
            </div>
          }
        />
        {/* Routes for individual games */}
        <Route path="word-scramble" element={<WordScramble />} />
        <Route path="word-match" element={<WordMatch />} />
        <Route path="hangman" element={<Hangman />} />
        <Route path="vocabulary-quiz" element={<VocabularyQuiz />} />
      </Routes>
    </div>
  );
};

// Export the Games component for use in the application
export default Games;
