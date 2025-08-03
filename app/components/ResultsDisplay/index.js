// ResultsDisplay.js
import React, { useState } from "react";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import "react-circular-progressbar/dist/styles.css";

const errorColors = {
  Mispronunciation: "bg-yellow-200 text-yellow-900",
  Omission: "bg-gray-400 text-gray-800",
  Insertion: "bg-red-600 text-white",
  None: "",
};

const scoreLabelMap = {
  accuracyScore: "Accuracy",
  pronunciationScore: "Pronunciation",
  fluencyScore: "Fluency",
  completenessScore: "Completeness",
};

const getScoreColor = (score) => {
  if (score >= 80) return "#38bdf8";
  if (score >= 60) return "#fde047";
  return "#ef4444";
};

export default function ResultsDisplay({ result, referenceText, audioUrl }) {
  const errorTypes = ["Mispronunciation", "Omission", "Insertion"];
  // Toggle state for each error type
  const [visibleErrors, setVisibleErrors] = useState({
    Mispronunciation: true,
    Omission: true,
    Insertion: true,
  });

  // Count how many occurrences per error type
  const counts = {};
  errorTypes.forEach(
    (type) =>
      (counts[type] =
        result.words.filter(
          (w) => w.PronunciationAssessment?.ErrorType === type
        ).length || 0)
  );

  const transcriptWords = result.words;
  const scores = {
    accuracyScore: result.accuracyScore,
    pronunciationScore: result.pronunciationScore,
    fluencyScore: result.fluencyScore,
    completenessScore: result.completenessScore,
  };

  // Handler for toggling error show/hide switch
  function handleToggle(errorType) {
    setVisibleErrors((ve) => ({
      ...ve,
      [errorType]: !ve[errorType],
    }));
  }

  return (
    <div className="flex flex-col items-stretch w-full space-y-6">
        {/* Score progress circles */}
        <div className="flex flex-row justify-center items-center gap-7 pt-8 mb-2">
          {Object.entries(scores).map(([key, value]) => (
            <div key={key} className="flex flex-col items-center">
              <div style={{ width: 80, height: 80 }}>
                <CircularProgressbar
                  value={typeof value === "number" ? value : 0}
                  maxValue={100}
                  text={
                    typeof value === "number"
                      ? `${Math.round(value)}`
                      : "--"
                  }
                  styles={buildStyles({
                    pathColor: getScoreColor(value),
                    trailColor: "#222",
                    textColor: "#cbd5e1",
                    textSize: "24px",
                    backgroundColor: "#0f172a",
                  })}
                />
              </div>
              <span className="mt-2 text-xs tracking-wide text-slate-400">
                {scoreLabelMap[key]}
              </span>
            </div>
          ))}
        </div>
        
        {/* Transcript display with per-word highlights */}
        <div className="mb-3">
          {transcriptWords.map((w, idx) => {
            const error = w.PronunciationAssessment?.ErrorType;
            // The highlight is only shown if toggle "on" for that error type
            const highlight =
              error === "None" ||
              !error ||
              (visibleErrors[error] ?? true);
            return (
              <span
                key={idx}
                className={`inline-block px-1 m-0.5 rounded transition-all duration-100 ${
                  highlight ? errorColors[error] || "" : ""
                }`}
                style={{
                  border:
                    error && highlight
                      ? "1px dotted #555"
                      : undefined,
                  opacity: highlight ? 1 : 0.28,
                }}
              >
                {w.Word}
              </span>
            );
          })}
        </div>

        {/* Error toggles/counters */}
        <ul className="flex flex-row justify-center items-center gap-7 pt-4 pb-4">
          {errorTypes.map((type) => (
            <li key={type} className="flex items-center space-x-1">
              <label className="flex items-center cursor-pointer space-x-1">
                <input
                  type="checkbox"
                  checked={visibleErrors[type]}
                  onChange={() => handleToggle(type)}
                  className="accent-blue-500 w-4 h-4"
                />
                <span className={`capitalize px-2 py-0.5 rounded ${errorColors[type] || ''}`}>{type}</span>
                <span className="ml-1 text-xs bg-gray-200 text-gray-700 px-2 rounded-full">{counts[type]}</span>
              </label>
            </li>
          ))}
        </ul>

        {/* Detailed word analysis table */}
        <div className="bg-slate-900 rounded-xl shadow-md p-4 mt-4 overflow-x-auto">
          <table className="w-full border-separate border-spacing-y-2 text-sm">
            <thead>
              <tr className="uppercase text-xs text-slate-400 border-b border-slate-700">
                <th className="text-left font-medium py-2 px-3">Word</th>
                <th className="text-left font-medium py-2 px-3">Accuracy</th>
                <th className="text-left font-medium py-2 px-3">Error Type</th>
              </tr>
            </thead>
            <tbody>
              {transcriptWords.map((word, i) => (
                <tr
                  key={i}
                  className={
                    i % 2 === 0
                      ? "bg-slate-800/90"
                      : "bg-slate-800/70"
                  }
                >
                  <td className="py-2 px-3 font-mono tracking-wide">{word.Word}</td>
                  <td
                    className={`py-2 px-3 font-bold rounded 
                      ${
                        word.PronunciationAssessment?.AccuracyScore >= 80
                          ? "bg-blue-900 text-blue-200"
                          : word.PronunciationAssessment?.AccuracyScore >= 60
                          ? "bg-yellow-900 text-yellow-200"
                          : "bg-red-900 text-red-200"
                      }
                    `}
                    style={{ minWidth: 70 }}
                  >
                    {typeof word.PronunciationAssessment?.AccuracyScore === "number"
                      ? `${Math.round(word.PronunciationAssessment.AccuracyScore)}%`
                      : "--"}
                  </td>
                  <td className="py-2 px-3">
                    {word.PronunciationAssessment?.ErrorType &&
                    word.PronunciationAssessment.ErrorType !== "None" ? (
                      <span
                        className={`capitalize px-2 py-0.5 rounded text-sm font-medium ${
                          errorColors[word.PronunciationAssessment.ErrorType] || ""
                        }`}
                        style={{ letterSpacing: "0.04em" }}
                      >
                        {word.PronunciationAssessment.ErrorType}
                      </span>
                    ) : (
                      <span className="text-slate-500"> </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

    </div>
  );
}
