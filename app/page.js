"use client";
import { useState } from "react";
import ScriptInput from "./components/ScriptInput";
import AudioRecorder from "./components/AudioRecorder";
import AudioPlayer from "./components/AudioPlayer";
import Submit from "./components/Submit";
import Header from "./components/Header";
import Image from "next/image";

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
        <div className="mt-6 w-full p-4 bg-gray-800 rounded-md">
          <h3 className="text-lg font-medium mb-2">
            <span className="mr-2">評価結果</span>
            <span className="text-sm text-gray-400">(Assessment Results)</span>
          </h3>
          
          {/* Overall Score Card */}
          <div className="mb-4 p-3 bg-gray-900 rounded-md">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-md font-medium">Overall Performance</h4>
              <div className="text-xl font-bold">
                {Math.round((
                  result.accuracyScore + 
                  result.fluencyScore + 
                  result.completenessScore + 
                  result.pronunciationScore
                ) / 4)}%
              </div>
            </div>
          </div>
          
          {/* Score Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {[
              { name: '正確さ (Accuracy)', score: result.accuracyScore, description: 'How accurately you pronounced the words' },
              { name: '流暢さ (Fluency)', score: result.fluencyScore, description: 'How smoothly you spoke without pauses' },
              { name: '完全性 (Completeness)', score: result.completenessScore, description: 'How much of the script you covered' },
              { name: '発音 (Pronunciation)', score: result.pronunciationScore, description: 'Quality of your speech sounds' }
            ].map((item, i) => (
              <div key={i} className="p-3 bg-gray-700 rounded-md">
                <div className="flex justify-between items-center mb-1">
                  <div className="font-medium">{item.name}</div>
                  <div className={`text-lg font-bold ${
                    item.score >= 80 ? 'text-green-400' : 
                    item.score >= 60 ? 'text-yellow-400' : 
                    'text-red-400'
                  }`}>{item.score}%</div>
                </div>
                <div className="w-full bg-gray-600 rounded-full h-2.5 mb-1">
                  <div 
                    className={`h-2.5 rounded-full ${
                      item.score >= 80 ? 'bg-green-500' : 
                      item.score >= 60 ? 'bg-yellow-500' : 
                      'bg-red-500'
                    }`} 
                    style={{width: `${item.score}%`}}
                  ></div>
                </div>
                <p className="text-xs text-gray-400">{item.description}</p>
              </div>
            ))}
          </div>
          
          {/* Word-by-word Assessment */}
          {result.words && (
            <div className="mt-4">
              <h4 className="text-md font-medium mb-2">
                <span className="mr-2">単語ごとの評価</span>
                <span className="text-sm text-gray-400">(Word-by-word Assessment)</span>
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-700">
                      <th className="p-2 text-left">単語 (Word)</th>
                      <th className="p-2 text-center">正確さ (Accuracy)</th>
                      <th className="p-2 text-left">エラータイプ (Error Type)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.words.map((word, index) => {
                      const errorTypeMap = {
                        "None": "なし (None)",
                        "Omission": "省略 (Omission)",
                        "Insertion": "挿入 (Insertion)",
                        "Mispronunciation": "発音不正確 (Mispronunciation)"
                      };
                      
                      return (
                        <tr key={index} className={index % 2 === 0 ? 'bg-gray-800' : 'bg-gray-900'}>
                          <td className="p-2 font-medium">{word.Word}</td>
                          <td className="p-2 text-center">
                            <span className={`inline-block px-2 py-1 rounded-full text-xs ${
                              word.AccuracyScore >= 80 ? 'bg-green-900 text-green-300' : 
                              word.AccuracyScore >= 60 ? 'bg-yellow-900 text-yellow-300' : 
                              'bg-red-900 text-red-300'
                            }`}>
                              {word.AccuracyScore}%
                            </span>
                          </td>
                          <td className="p-2">{errorTypeMap[word.ErrorType] || errorTypeMap["None"]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              <div className="mt-4 p-3 bg-blue-900 bg-opacity-30 border border-blue-700 rounded-md">
                <h5 className="text-sm font-medium text-blue-300 mb-1">発音のヒント (Pronunciation Tips)</h5>
                <p className="text-xs text-gray-300">
                  Pay special attention to words marked in red or yellow. Try to speak clearly and match the rhythm of native Japanese speech.
                  Practice longer phrases to improve your fluency score.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
