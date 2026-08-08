// Import React hooks and Link for navigation
import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import "../../assets/styles/games.css";

// Bank of words with their hints for the scramble game
const WORDS = [
  { word: "language", hint: "A system of communication used by people" },
  { word: "grammar", hint: "The rules of a language" },
  { word: "vocabulary", hint: "The words used in a language" },
  { word: "pronunciation", hint: "The way a word is spoken" },
  { word: "fluent", hint: "Able to speak easily and smoothly" },
  { word: "adjective", hint: "A word that describes a noun" },
  { word: "synonym", hint: "A word with a similar meaning" },
  { word: "sentence", hint: "A group of words expressing a complete thought" },
  { word: "conversation", hint: "A talk between two or more people" },
  { word: "comprehension", hint: "The ability to understand something" },
  { word: "literature", hint: "Written works such as novels and poems" },
  { word: "dialogue", hint: "A written conversation between characters" },
  { word: "edition", hint: "A particular version of a published book" },
  { word: "phrasal", hint: "Relating to multi-word verbs like 'give up'" },
  { word: "narrative", hint: "A spoken or written account of events" },
  { word: "clause", hint: "A group of words containing a verb" },
  { word: "passive", hint: "A voice where the subject receives the action" },
  { word: "metaphor", hint: "A figure of speech comparing two unlike things" },
];

// Shuffle an array of characters/items
const shuffle = (array) => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const WordScramble = () => {
  // Index of the current word
  const [index, setIndex] = useState(0);
  // Scrambled letters currently displayed
  const [scrambled, setScrambled] = useState([]);
  // User's current input
  const [guess, setGuess] = useState("");
  // Feedback message after checking
  const [message, setMessage] = useState("");
  // Whether the current word has been solved
  const [solved, setSolved] = useState(false);
  // Score count
  const [score, setScore] = useState(0);
  // Total attempts
  const [attempts, setAttempts] = useState(0);

  const currentWord = WORDS[index];

  // Load a new scrambled word whenever the index changes
  useEffect(() => {
    let scrambledLetters = shuffle(currentWord.word.toLowerCase().split(""));
    // Reshuffle if the scrambled word happens to equal the original
    while (scrambledLetters.join("") === currentWord.word.toLowerCase()) {
      scrambledLetters = shuffle(scrambledLetters);
    }
    setScrambled(scrambledLetters);
    setGuess("");
    setMessage("");
    setSolved(false);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle the guess submission
  const handleCheck = useCallback(() => {
    if (!guess.trim() || solved) return;
    setAttempts((prev) => prev + 1);
    if (guess.trim().toLowerCase() === currentWord.word.toLowerCase()) {
      setSolved(true);
      setScore((prev) => prev + 1);
      setMessage("Correct! Well done. ");
    } else {
      setMessage("Not quite. Try again!");
    }
  }, [guess, solved, currentWord.word]);

  // Move to the next word and reset state
  const handleNext = () => {
    setIndex((prev) => (prev + 1) % WORDS.length);
  };

  // Skip the current word without scoring
  const handleSkip = () => {
    setIndex((prev) => (prev + 1) % WORDS.length);
  };

  return (
    <div className="game-page">
      <div className="game-nav">
        <Link to="/dashboard/games" className="game-back-link">
          &larr; All Games
        </Link>
      </div>

      <div className="game-header">
        <h1>Word Scramble</h1>
        <p>Rearrange the letters to spell the correct English word.</p>
      </div>

      <div className="game-stats">
        <div className="game-stat">
          <span className="game-stat-value">{score}</span>
          <span className="game-stat-label">Solved</span>
        </div>
        <div className="game-stat">
          <span className="game-stat-value">{attempts}</span>
          <span className="game-stat-label">Attempts</span>
        </div>
      </div>

      <div className="scramble-board">
        <div className="scramble-word" aria-label="Scrambled letters">
          {scrambled.map((letter, i) => (
            <span key={i} className="scramble-tile">
              {letter}
            </span>
          ))}
        </div>

        <p className="scramble-hint">
          <strong>Hint:</strong> {currentWord.hint}
        </p>

        <form
          className="scramble-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleCheck();
          }}
        >
          <input
            type="text"
            className="scramble-input"
            placeholder="Type the word..."
            value={guess}
            onChange={(e) => {
              setGuess(e.target.value);
              setMessage("");
            }}
            disabled={solved}
          />
          <button type="submit" className="scramble-button" disabled={solved}>
            Check
          </button>
        </form>

        {message && (
          <p className={solved ? "game-message success" : "game-message error"}>
            {message}
          </p>
        )}

        {solved && (
          <p className="scramble-correct-word">
            The word was: <strong>{currentWord.word}</strong>
          </p>
        )}

        <div className="scramble-actions">
          <button
            className="game-button primary"
            onClick={solved ? handleNext : handleSkip}
          >
            {solved ? "Next Word" : "Skip"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WordScramble;
