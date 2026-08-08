// Import React hooks and Link for navigation
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "../../assets/styles/games.css";

// Words used in the hangman game with hints
const WORDS = [
  { word: "umbrella", hint: "Keeps you dry in the rain" },
  { word: "kitchen", hint: "Where food is prepared" },
  { word: "mountain", hint: "A very high hill" },
  { word: "butterfly", hint: "A colourful flying insect" },
  { word: "calendar", hint: "Shows the days and months" },
  { word: "dictionary", hint: "A book of word meanings" },
  { word: "elephant", hint: "A very large grey animal" },
  { word: "guitar", hint: "A stringed musical instrument" },
  { word: "library", hint: "A place full of books" },
  { word: "journey", hint: "A trip from one place to another" },
  { word: "chocolate", hint: "A sweet treat made from cocoa" },
  { word: "adventure", hint: "An exciting experience" },
  { word: "knowledge", hint: "Facts and information you know" },
  { word: "breakfast", hint: "The first meal of the day" },
];

// Maximum allowed wrong guesses
const MAX_WRONG = 6;

const Hangman = () => {
  const [word, setWord] = useState("");
  const [hint, setHint] = useState("");
  const [guessed, setGuessed] = useState([]);
  const [wrongCount, setWrongCount] = useState(0);
  const [wins, setWins] = useState(0);
  const [losses, setLosses] = useState(0);

  // Pick a random word for a new game
  const newGame = () => {
    const { word, hint } = WORDS[Math.floor(Math.random() * WORDS.length)];
    setWord(word.toLowerCase());
    setHint(hint);
    setGuessed([]);
    setWrongCount(0);
  };

  useEffect(() => {
    newGame();
  }, []);

  // Check if the game is won
  const isWon =
    word &&
    word.split("").every((letter) => guessed.includes(letter));
  // Check if the game is lost
  const isLost = wrongCount >= MAX_WRONG;
  const gameOver = isWon || isLost;

  // Handle a letter guess
  const handleGuess = (letter) => {
    if (gameOver || guessed.includes(letter)) return;
    const newGuessed = [...guessed, letter];
    setGuessed(newGuessed);
    if (!word.includes(letter)) {
      const newWrong = wrongCount + 1;
      setWrongCount(newWrong);
      if (newWrong >= MAX_WRONG) {
        setLosses((prev) => prev + 1);
      }
    } else if (
      word.split("").every((l) => newGuessed.includes(l))
    ) {
      setWins((prev) => prev + 1);
    }
  };

  // Render the hangman figure based on wrong guesses
  const renderHangman = () => (
    <div className="hangman-figure" aria-label="Hangman drawing">
      <div className="hangman-pole">
        <div className="hangman-top"></div>
        <div className="hangman-rope"></div>
        <div className="hangman-pole-stand"></div>
      </div>
      <div className="hangman-body">
        {wrongCount >= 1 && <div className="hangman-head"></div>}
        {wrongCount >= 2 && <div className="hangman-torso"></div>}
        {wrongCount >= 3 && <div className="hangman-arm-left"></div>}
        {wrongCount >= 4 && <div className="hangman-arm-right"></div>}
        {wrongCount >= 5 && <div className="hangman-leg-left"></div>}
        {wrongCount >= 6 && <div className="hangman-leg-right"></div>}
      </div>
    </div>
  );

  const letters = "abcdefghijklmnopqrstuvwxyz".split("");

  return (
    <div className="game-page">
      <div className="game-nav">
        <Link to="/dashboard/games" className="game-back-link">
          &larr; All Games
        </Link>
      </div>

      <div className="game-header">
        <h1>Hangman</h1>
        <p>Guess the hidden word one letter at a time. Six wrong guesses and you lose.</p>
      </div>

      <div className="game-stats">
        <div className="game-stat">
          <span className="game-stat-value">{wins}</span>
          <span className="game-stat-label">Wins</span>
        </div>
        <div className="game-stat">
          <span className="game-stat-value">{losses}</span>
          <span className="game-stat-label">Losses</span>
        </div>
      </div>

      <div className="hangman-container">
        <div className="hangman-left">
          {renderHangman()}
          <p className="hangman-wrong">
            Wrong guesses: {wrongCount} / {MAX_WRONG}
          </p>
        </div>

        <div className="hangman-right">
          <p className="hangman-hint">
            <strong>Hint:</strong> {hint}
          </p>

          <div className="hangman-word" aria-label="Hidden word">
            {word.split("").map((letter, i) => (
              <span key={i} className="hangman-letter">
                {guessed.includes(letter) ? letter : "_"}
              </span>
            ))}
          </div>

          {gameOver && (
            <div className="game-complete">
              {isWon ? (
                <p className="game-message success">You won! The word was &quot;{word}&quot;.</p>
              ) : (
                <p className="game-message error">You lost! The word was &quot;{word}&quot;.</p>
              )}
              <button className="game-button primary" onClick={newGame}>
                Play Again
              </button>
            </div>
          )}

          {!gameOver && (
            <div className="hangman-keys">
              {letters.map((letter) => {
                const used = guessed.includes(letter);
                const isCorrect = used && word.includes(letter);
                return (
                  <button
                    key={letter}
                    className={`hangman-key ${used ? (isCorrect ? "correct" : "wrong") : ""}`}
                    onClick={() => handleGuess(letter)}
                    disabled={used}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Hangman;
