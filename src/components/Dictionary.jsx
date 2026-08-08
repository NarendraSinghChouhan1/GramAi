// Import React for building UI components and hooks for managing state
import { useState } from "react";
// Import the 'translate' library for language translation functionality
import translate from "translate";
// Import the stylesheet for styling the dictionary component
import "../assets/styles/Dictionary.css";

// Initialize the 'translate' library with Google's free translation engine
translate.engine = 'google';

const Dictionary = () => {
  // State for storing the word entered by the user
  const [query, setQuery] = useState("");
  // State for storing the fetched dictionary entry
  const [entry, setEntry] = useState(null);
  // State for storing translations of the word in different languages
  const [translations, setTranslations] = useState(null);
  // State for showing a loading indicator during data fetch
  const [loading, setLoading] = useState(false);
  // State for showing an error message
  const [error, setError] = useState("");

  // Function to fetch word definitions, phonetics and examples
  const fetchDefinition = async (word) => {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );
    if (!response.ok) {
      throw new Error("Word not found");
    }
    const data = await response.json();
    return data[0] || null;
  };

  // Function to fetch translations using the 'translate' library
  const fetchTranslations = async (word) => {
    try {
      const hindi = await translate(word, { to: 'hi' });
      const bengali = await translate(word, { to: 'bn' });
      const telugu = await translate(word, { to: 'te' });
      return { hindi, bengali, telugu };
    } catch (error) {
      console.error("Error fetching translations:", error);
      return null;
    }
  };

  // Function to handle the search action and fetch data
  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    const word = query.trim();
    if (!word) {
      setError("Please enter a word to search.");
      return;
    }

    setLoading(true);
    setError("");
    setEntry(null);
    setTranslations(null);
    try {
      const [entryData, translationData] = await Promise.all([
        fetchDefinition(word).catch((err) => {
          setError(err.message === "Word not found" ? `No definition found for "${word}".` : "Failed to fetch definition.");
          return null;
        }),
        fetchTranslations(word),
      ]);
      setEntry(entryData);
      setTranslations(translationData);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content"> {/* Wrapper for consistent global structure */}
      {/* Top bar section with title and profile options */}
      <div className="top-bar">
        <div className="heading">
          <h1>Learn from the best</h1>
        </div>
      </div>

      {/* Main dictionary content section */}
      <div className="dictionary-container">
        <h1 className="title">Dictionary</h1>

        {/* Search bar for entering the word to search */}
        <form className="search-bar" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Enter a word..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setError("");
            }}
            className="input-field"
          />
          <button type="submit" className="search-button" disabled={loading}>
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        {/* Show error if any */}
        {error && <p className="dictionary-error">{error}</p>}

        {/* Show a loading indicator when data is being fetched */}
        {loading && <p className="loading">Loading...</p>}

        {/* Display definition once fetched */}
        {entry && (
          <div className="entry-section">
            <div className="entry-header">
              <h2>{entry.word}</h2>
              {entry.phonetic && <span className="entry-phonetic">{entry.phonetic}</span>}
            </div>

            {entry.meanings && entry.meanings.map((meaning, i) => (
              <div key={i} className="meaning-section">
                <h3 className="meaning-part">{meaning.partOfSpeech}</h3>
                <ul>
                  {meaning.definitions.slice(0, 3).map((def, j) => (
                    <li key={j} className="meaning-item">
                      <span>{def.definition}</span>
                      {def.example && <em className="meaning-example">&quot;{def.example}&quot;</em>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Display translations once fetched */}
        {translations && (
          <div className="translations-section">
            <h2>Translations:</h2>
            <ul>
              <li>Hindi: {translations.hindi}</li>
              <li>Bengali: {translations.bengali}</li>
              <li>Telugu: {translations.telugu}</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dictionary; // Export the Dictionary component for use in other parts of the app
