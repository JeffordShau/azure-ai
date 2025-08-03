"use client";
import { useState } from "react";
import ScriptInput from "./components/ScriptInput";
import AudioRecorder from "./components/AudioRecorder";
import AudioPlayer from "./components/AudioPlayer";
import Submit from "./components/Submit";
import Header from "./components/Header";
import ResultsDisplay from "./components/ResultsDisplay";

export default function Home() {

  const [script, setScript] = useState('おはいようございます。');
  const [result, setResult] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);

  const handleAudioRecorded = (blob) => {
    setAudioBlob(blob);
  }

  return (
    <main className="container mx-auto px-4 py-8 max-w-4xl bg-gradient-to-b from-transparent to-black/20 rounded-lg backdrop-blur-sm">
      <Header />
      <ScriptInput script={script} setScript={setScript} />
      <AudioRecorder onAudioRecorded={handleAudioRecorded} />
      <AudioPlayer audioBlob={audioBlob} />
      <Submit script={script} audioBlob={audioBlob} onResultsReceived={setResult} />
      
      {result && (
        <ResultsDisplay
          result={result}
          audioUrl={audioBlob ? URL.createObjectURL(audioBlob) : null}
        />
      )}
    </main>
  );
}
