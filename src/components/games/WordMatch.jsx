// Import React hooks and Link for navigation
import { useState } from "react";
import { Link } from "react-router-dom";
import "../../assets/styles/games.css";

// Pairs of words with their type (synonym or antonym)
const PAIRS = [
  { a: "happy", b: "joyful", type: "synonym" },
  { a: "big", b: "small", type: "antonym" },
  { a: "quick", b: "fast", type: "synonym" },
  { a: "difficult", b: "easy", type: "antonym" },
  { a: "beautiful", b: "gorgeous", type: "synonym" },
  { a: "ancient", b: "modern", type: "antonym" },
  { a: "angry", b: "furious", type: "synonym" },
  { a: "begin", b: "finish", type: "antonym" },
  { a: "wealthy", b: "rich", type: "synonym" },
  { a: "silent", b: "noisy", type: "antonym" },
  { a: "brave", b: "courageous", type: "synonym" },
  { a: "full", b: "empty", type: "antonym" },
  { a: "intelligent", b: "clever", type: "synonym" },
  { a: "advance", b: "retreat", type: "antonym" },
];

// Pick a random set of pairs for a round
const pickRound = () => {
  const shuffled = [...PAIRS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 6);
};

// Shuffle an array
const shuffle = (array) => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const WordMatch = () => {
  const [round, setRound] = useState(() => pickRound());
  const [leftWords, setLeftWords] = useState(() =>
    shuffle(round.map((p) => ({ id: p.a, text: p.a })))
  );
  const [rightWords, setRightWords] = useState(() =>
    shuffle(round.map((p) => ({ id: p.b, text: p.b })))
  );
  // Map of matched ids: leftWordId -> rightWordId
  const [matches, setMatches] = useState({});
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [message, setMessage] = useState("");
  const [score, setScore] = useState(0);

  const total = round.length;
  const matchedCount = Object.keys(matches).length;

  // Reset a new round
  const handleNewRound = () => {
    const newRound = pickRound();
    setRound(newRound);
    setLeftWords(shuffle(newRound.map((p) => ({ id: p.a, text: p.a }))));
    setRightWords(shuffle(newRound.map((p) => ({ id: p.b, text: p.b }))));
    setMatches({});
    setSelectedLeft(null);
    setMessage("");
  };

  // Handle clicking a left word
  const handleLeftClick = (word) => {
    if (matches[word.id]) return;
    setSelectedLeft(word.id === selectedLeft ? null : word.id);
    setMessage("");
  };

  // Handle clicking a right word
  const handleRightClick = (word) => {
    if (!selectedLeft) {
      setMessage("Pick a word from the left column first.");
      return;
    }
    const pair = round.find((p) => p.a === selectedLeft);
    if (pair && pair.b === word.id) {
      const newMatches = { ...matches, [selectedLeft]: word.id };
      setMatches(newMatches);
      setSelectedLeft(null);
      setMessage(`Correct match!`);
      setScore((prev) => prev + 1);
      if (Object.keys(newMatches).length === total) {
        setMessage("Round complete! Great job.");
      }
    } else {
      setMessage("That pair does not match. Try again.");
      setSelectedLeft(null);
    }
  };

  return (
    <div className="game-page">
      <div className="game-nav">
        <Link to="/dashboard/games" className="game-back-link">
          &larr; All Games
        </Link>
      </div>

      <div className="game-header">
        <h1>Word Match</h1>
        <p>Match each word on the left with its synonym or opposite on the right.</p>
      </div>

      <div className="game-stats">
        <div className="game-stat">
          <span className="game-stat-value">
            {matchedCount}/{total}
          </span>
          <span className="game-stat-label">Matched</span>
        </div>
        <div className="game-stat">
          <span className="game-stat-value">{score}</span>
          <span className="game-stat-label">Total correct</span>
        </div>
      </div>

      {message && (
        <p
          className={
            matchedCount === total
              ? "game-message success"
              : "game-message info"
          }
        >
          {message}
        </p>
      )}

      {matchedCount === total ? (
        <div className="game-complete">
          <p>You matched all {total} pairs!</p>
          <button className="game-button primary" onClick={handleNewRound}>
            Play Again
          </button>
        </div>
      ) : (
        <div className="match-grid">
          <div className="match-column">
            {leftWords.map((word) => {
              const isMatched = !!matches[word.id];
              const isSelected = selectedLeft === word.id;
              return (
                <button
                  key={word.id}
                  className={`match-word ${
                    isMatched ? "matched" : ""
                  } ${isSelected ? "selected" : ""}`}
                  onClick={() => handleLeftClick(word)}
                  disabled={isMatched}
                >
                  {word.text}
                  {isMatched && <span className="match-check">&#10003;</span>}
                </button>
              );
            })}
          </div>
          <div className="match-column">
            {rightWords.map((word) => {
              const isMatched = Object.values(matches).includes(word.id);
              return (
                <button
                  key={word.id}
                  className={`match-word ${isMatched ? "matched" : ""}`}
                  onClick={() => handleRightClick(word)}
                  disabled={isMatched}
                >
                  {word.text}
                  {isMatched && <span className="match-check">&#10003;</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default WordMatch;
