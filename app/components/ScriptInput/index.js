'use client';
import { useState } from 'react';

export default function ScriptInput({ script, setScript }) {
    const [showExamples, setShowExamples] = useState(false);
    
    const exampleScripts = [
        '私はきょねんのたんじょうびにアイさんにかわいいおべんとうばこをもらいましたよ。今もつかっています。',
        'おはようございます。元気ですか？',
        'これは日本語の発音練習です。',
        '私の名前は田中です。よろしくお願いします。',
        '東京に住んでいます。日本の首都です。'
    ];
    
    const handleExampleClick = (example) => {
        setScript(example);
        setShowExamples(false);
    };
    
    return (
        <div>
            <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-medium">
                    <span className="mr-2">日本語のスクリプト</span>
                </h2>
                <button 
                    type="button"
                    onClick={() => setShowExamples(!showExamples)}
                    className="text-sm text-blue-400 hover:text-blue-300"
                >
                    {showExamples ? 'Hide Examples' : 'Show Examples'}
                </button>
            </div>
            
            {showExamples && (
                <div className="mb-4 p-3 bg-gray-800 rounded-md">
                    <p className="text-sm text-gray-300 mb-2">Example Scripts (Click to Select):</p>
                    <div className="grid grid-cols-1 gap-2">
                        {exampleScripts.map((example, index) => (
                            <button 
                                key={index}
                                onClick={() => handleExampleClick(example)}
                                className="text-left p-2 bg-gray-700 hover:bg-gray-600 rounded-md text-sm"
                            >
                                {example}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            
            <textarea
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="w-full h-40 p-4 bg-gray-900 border border-gray-700 rounded-md resize-none font-sans"
                placeholder="日本語のスクリプトを入力してください..."
                lang="ja"
            />
        </div>
    )
}
