// Import React hooks and Link for navigation
import { useState } from "react";
import { Link } from "react-router-dom";
import "../../assets/styles/games.css";

// Quiz questions about word meanings and grammar
const QUESTIONS = [
  {
    question: "What is the meaning of 'benevolent'?",
    options: ["Kind and generous", "Angry and aggressive", "Lazy and careless", "Quiet and shy"],
    answer: 0,
  },
  {
    question: "Which word is a synonym for 'purchase'?",
    options: ["Sell", "Buy", "Borrow", "Trade"],
    answer: 1,
  },
  {
    question: "What is an antonym of 'temporary'?",
    options: ["Brief", "Short-lived", "Permanent", "Instant"],
    answer: 2,
  },
  {
    question: "Which sentence is grammatically correct?",
    options: [
      "She don't like coffee.",
      "She doesn't likes coffee.",
      "She doesn't like coffee.",
      "She don't likes coffee.",
    ],
    answer: 2,
  },
  {
    question: "What is the plural of 'child'?",
    options: ["Childs", "Childes", "Children", "Childrens"],
    answer: 2,
  },
  {
    question: "What does 'eloquent' mean?",
    options: [
      "Fluent and persuasive in speaking",
      "Easily confused",
      "Reluctant to speak",
      "Extremely loud",
    ],
    answer: 0,
  },
  {
    question: "Choose the correct past tense of 'run'.",
    options: ["Runned", "Ran", "Runs", "Running"],
    answer: 1,
  },
  {
    question: "Which word is a synonym for 'abundant'?",
    options: ["Scarce", "Plentiful", "Limited", "Rare"],
    answer: 1,
  },
  {
    question: "What does the prefix 'un-' in 'unhappy' mean?",
    options: ["Very", "Again", "Not", "Before"],
    answer: 2,
  },
  {
    question: "Choose the correct article: '___ apple a day keeps the doctor away.'",
    options: ["A", "An", "The", "No article"],
    answer: 1,
  },
];

const VocabularyQuiz = () => {
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState(null);
  const [finished, setFinished] = useState(false);

  const question = QUESTIONS[current];
  const total = QUESTIONS.length;

  // Handle selecting an answer
  const handleSelect = (i) => {
    if (selected !== null) return;
    setSelected(i);
    if (i === question.answer) {
      setScore((prev) => prev + 1);
    }
  };

  // Move to the next question or finish
  const handleNext = () => {
    if (current + 1 >= total) {
      setFinished(true);
    } else {
      setCurrent((prev) => prev + 1);
      setSelected(null);
    }
  };

  // Restart the entire quiz
  const handleRestart = () => {
    setCurrent(0);
    setScore(0);
    setSelected(null);
    setFinished(false);
  };

  return (
    <div className="game-page">
      <div className="game-nav">
        <Link to="/dashboard/games" className="game-back-link">
          &larr; All Games
        </Link>
      </div>

      <div className="game-header">
        <h1>Vocabulary Quiz</h1>
        <p>Answer the questions to test your understanding of English.</p>
      </div>

      {finished ? (
        <div className="game-complete quiz-result">
          <div className="game-stats">
            <div className="game-stat">
              <span className="game-stat-value">
                {score}/{total}
              </span>
              <span className="game-stat-label">Your score</span>
            </div>
            <div className="game-stat">
              <span className="game-stat-value">
                {Math.round((score / total) * 100)}%
              </span>
              <span className="game-stat-label">Accuracy</span>
            </div>
          </div>
          <p className="game-message success">
            {score === total
              ? "Perfect score! Outstanding work."
              : score >= total / 2
              ? "Great job! Keep practicing."
              : "Keep learning and try again!"}
          </p>
          <button className="game-button primary" onClick={handleRestart}>
            Play Again
          </button>
        </div>
      ) : (
        <div className="quiz-container">
          <div className="quiz-progress">
            Question {current + 1} of {total}
            <div className="quiz-progress-bar">
              <div
                className="quiz-progress-fill"
                style={{ width: `${((current + 1) / total) * 100}%` }}
              ></div>
            </div>
          </div>

          <h3 className="quiz-question">{question.question}</h3>

          <div className="quiz-options">
            {question.options.map((option, i) => {
              let className = "quiz-option";
              if (selected !== null) {
                if (i === question.answer) {
                  className += " correct";
                } else if (i === selected) {
                  className += " wrong";
                }
              }
              return (
                <button
                  key={i}
                  className={className}
                  onClick={() => handleSelect(i)}
                  disabled={selected !== null}
                >
                  <span className="quiz-option-letter">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="quiz-feedback">
              <p
                className={
                  selected === question.answer
                    ? "game-message success"
                    : "game-message error"
                }
              >
                {selected === question.answer
                  ? "Correct!"
                  : `Incorrect. The answer was "${question.options[question.answer]}".`}
              </p>
              <button className="game-button primary" onClick={handleNext}>
                {current + 1 >= total ? "See Results" : "Next Question"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VocabularyQuiz;
