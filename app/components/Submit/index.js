'use client';

import { useState } from 'react';
import { sendToAPI } from '@lib/sendToAPI';
import Image from 'next/image';

export default function Submit({ script, audioBlob, onResultsReceived }) {
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async () => {
        if (!audioBlob) return;
        if (!script.trim()) {
            setError('スクリプトを入力してください (Please enter a script)');
            return;
        }
        
        // Log submission start and details
        console.log('📝 Submission started:', {
            scriptLength: script.length,
            scriptContent: script,
            audioBlob: {
                size: `${(audioBlob.size / 1024).toFixed(2)} KB`,
                type: audioBlob.type
            },
            timestamp: new Date().toISOString()
        });
        
        setError(null);
        setIsProcessing(true);
        try {
            // Set a client-side timeout to ensure UI unblocks even if server never responds
            // Set to 50 seconds to match our backend timeout (45 seconds + buffer)
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error('Request timed out after 50 seconds')), 50000);
            });
            
            // Race between the API call and the timeout
            const result = await Promise.race([
                sendToAPI(audioBlob, script),
                timeoutPromise
            ]);
            
            // Log successful submission results
            console.log('✅ Submission successful:', {
                accuracyScore: result.accuracyScore,
                pronunciationScore: result.pronunciationScore,
                fluencyScore: result.fluencyScore,
                completenessScore: result.completenessScore,
                wordCount: result.words?.length || 0,
                timestamp: new Date().toISOString()
            });
            
            // Print full JSON result
            console.log('📋 Complete JSON result:', JSON.stringify(result, null, 2));
            
            onResultsReceived(result);
        } 
        catch (error) {
            console.error('Error submitting audio:', error);
            setError(`Failed to process audio: ${error.message}`);
        } 
        finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="mt-6">
            {error && (
                <div className="mb-4 p-3 bg-red-900 bg-opacity-30 border border-red-700 rounded-md">
                    <p className="text-red-300 text-sm">{error}</p>
                </div>
            )}
            
    <div className="p-3 bg-gray-800 rounded-md mb-4">
        <h3 className="text-sm font-medium mb-2 text-gray-300">
            <span className="mr-2"></span>
            <span className="text-xs text-gray-400">(Submission Checklist)</span>
        </h3>
        <ul className="text-sm space-y-2">
            <li className={`flex items-center p-2 rounded-md transition-all duration-300 ${
                script.trim() 
                    ? 'bg-green-900 bg-opacity-20 border border-green-700 text-green-400' 
                    : 'bg-gray-800 border border-gray-700 text-gray-500'
            }`}>
                <div className={`w-6 h-6 rounded-full mr-2 flex items-center justify-center ${
                    script.trim() ? 'bg-green-500' : 'bg-gray-700'
                }`}>
                    {script.trim() ? (
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                    ) : (
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    )}
                </div>
                <span className={script.trim() ? 'font-medium' : ''}>
                    日本語のスクリプト入力済み (Japanese script entered)
                </span>
            </li>
            <li className={`flex items-center p-2 rounded-md transition-all duration-300 ${
                audioBlob 
                    ? 'bg-green-900 bg-opacity-20 border border-green-700 text-green-400' 
                    : 'bg-gray-800 border border-gray-700 text-gray-500'
            }`}>
                <div className={`w-6 h-6 rounded-full mr-2 flex items-center justify-center ${
                    audioBlob ? 'bg-green-500' : 'bg-gray-700'
                }`}>
                    {audioBlob ? (
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                    ) : (
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    )}
                </div>
                <span className={audioBlob ? 'font-medium' : ''}>
                    音声録音またはアップロード済み (Audio recorded or uploaded)
                </span>
            </li>
        </ul>
    </div>

            <button
                onClick={handleSubmit}
                disabled={!script.trim() || !audioBlob || isProcessing}
                className={`w-full px-4 py-3 rounded-md font-medium text-lg flex items-center justify-center
                    ${!script.trim() || !audioBlob || isProcessing 
                        ? 'bg-gray-700 text-gray-400 cursor-not-allowed' 
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg'
                    }`}
            >
                {isProcessing ? (
                    <>
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        処理中... (Processing...)
                    </>
                ) : (
                    <>
                        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        発音を評価する (Submit for Assessment)
                    </>
                )}
            </button>
        </div>
    )
}
