// Importing React and useState hook, along with axios for making HTTP requests
import { useState, useRef, useEffect } from "react";
import axios from "axios";
import { API_URL } from "../api";
import '../assets/styles/speechPractice.css' // Importing the CSS for styling the component

const SpeechPractice = () => {
  // State hooks to manage generated text, transcription, feedback, and recording status
  const [transcription, setTranscription] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [recording, setRecording] = useState(false);
  const [supported, setSupported] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const recognitionRef = useRef(null);

  // Initialize the SpeechRecognition API (for speech-to-text functionality)
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  useEffect(() => {
    if (!SpeechRecognition) {
      setSupported(false);
    }
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [SpeechRecognition]);

  // Function to start recording and process speech-to-text
  const startRecording = () => {
    setError("");
    setFeedback(null);
    setTranscription("");

    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Enable continuous speech recognition
    recognition.interimResults = true; // Enable interim results for real-time transcription
    recognition.lang = "en-US"; // Set language to English
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      let interimTranscript = "";
      let finalTranscript = "";
      for (let i = 0; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      setTranscription(finalTranscript + interimTranscript);
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      if (event.error === "not-allowed") {
        setError("Microphone access was blocked. Allow mic access in your browser settings and reload.");
      } else if (event.error === "no-speech") {
        setError("No speech detected. Try speaking closer to the microphone.");
      } else if (event.error !== "aborted") {
        setError(`Recognition error: ${event.error}`);
      }
      stopRecording();
    };

    recognition.onend = () => {
      setRecording(false);
    };

    recognition.start();
    setRecording(true);
  };

  // Function to stop recording and stop speech recognition
  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setRecording(false);
  };

  // Function to fetch feedback for the transcription
  const fetchFeedback = async () => {
    if (!transcription.trim()) {
      alert("No transcription available. Please record something first."); // Alert if no transcription
      return;
    }

    setLoading(true);
    setError("");
    try {
      // Send transcription to the backend to get feedback
      const response = await axios.post(`${API_URL}/speech/feedback`, {
        speech_text: transcription,  // Send transcription as a parameter to the backend
      });
      setFeedback(response.data); // Update state with feedback from the server
    } catch (error) {
      console.error("Error fetching feedback:", error.message);
      setFeedback(null);
      setError("Failed to fetch feedback. Make sure the server is running and try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!supported) {
    return (
      <div className="speech-practice-container">
        <h2>Speech Practice</h2>
        <p className="speech-practice-error">
          Speech Recognition is not supported in this browser. Please use Chrome, Edge, or Safari.
        </p>
      </div>
    );
  }

  return (
    <div className="speech-practice-container">
      <h2>Speech Practice</h2>

      {/* Button to start or stop recording based on the recording state */}
      <div>
        <button onClick={recording ? stopRecording : startRecording}>
          {recording ? "Stop Recording" : "Start Recording"}
        </button>
      </div>

      {error && <p className="speech-practice-error">{error}</p>}

      {/* Textarea to display live transcription */}
      <textarea
        readOnly // Make textarea read-only to display the transcription
        value={transcription} // Set the transcription value to update the textarea
        placeholder="Your live transcription will appear here..."
        rows={4} // Set the number of rows for the textarea
        cols={50} // Set the number of columns for the textarea
      ></textarea>

      {/* Button to fetch feedback, disabled if there's no transcription */}
      <button onClick={fetchFeedback} disabled={!transcription.trim() || loading}>
        {loading ? "Fetching feedback..." : "Get Feedback"}
      </button>

      {/* Display feedback if available */}
      {feedback && (
        <div className="speech-practice-feedback">
          <h3>Feedback</h3>
          <p><strong>Transcription:</strong> {feedback.transcription}</p> {/* Display the transcription */}
          <p><strong>Feedback:</strong> {feedback.grammar_feedback}</p> {/* Display grammar feedback */}
          {feedback.suggested_sentence && (
            <p><strong>Suggested sentence:</strong> {feedback.suggested_sentence}</p>
          )}
        </div>
      )}
    </div>
  );
};

// Exporting the SpeechPractice component to be used in other parts of the app
export default SpeechPractice;
