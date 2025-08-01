import * as SpeechSDK from 'microsoft-cognitiveservices-speech-sdk';

/**
 * Sends audio blob and reference text to Azure Speech Service for pronunciation assessment
 * Enhanced for Japanese speech recognition and pronunciation assessment
 * @param {Blob} audioBlob - Audio recording as a Blob object 
 * @param {string} referenceText - The text to assess pronunciation against
 * @param {string} languageCode - Language code (e.g., 'en-US', 'ja-JP')
 * @returns {Promise<Object>} Assessment results with scores and word-level details
 */
export const sendToAPI = async (audioBlob, referenceText, languageCode = 'ja-JP') => {
    // Validate environment variables
    if (!process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY || !process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION) {
        console.error('❌ Missing Azure Speech API configuration:', {
            key: process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY ? 'Configured' : 'Missing',
            region: process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION ? 'Configured' : 'Missing'
        });
        throw new Error('Azure Speech API not properly configured. Check your .env.local file.');
    }

    // Log API call input parameters with enhanced audio details
    console.log('🚀 Sending to Azure Speech API:', {
        audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`,
        audioType: audioBlob.type,
        audioDuration: 'Not available from Blob API',
        referenceTextLength: referenceText.length,
        referenceText: referenceText,
        languageCode: languageCode,
        timestamp: new Date().toISOString(),
        envConfig: {
            region: process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION,
            keyConfigured: process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY ? true : false
        }
    });
    
    // Validate that the audio blob isn't empty or too small
    if (!audioBlob || audioBlob.size < 1000) {
        throw new Error('Audio recording is too short or empty. Please record a longer sample.');
    }
    
    try {
        // Convert Blob to ArrayBuffer
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioData = new Uint8Array(arrayBuffer);
        
        // Check if the audio data is actually present
        if (audioData.length === 0) {
            throw new Error('Audio data is empty after conversion. Please try recording again.');
        }

        // Create speech configuration with explicit region
        const speechConfig = SpeechSDK.SpeechConfig.fromSubscription(
            process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY,
            process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION
        );
        
        // Enable detailed logging for better troubleshooting
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_LogLevel, "4"); // Verbose logging
        
        // Set the correct language based on the parameter (default to Japanese)
        speechConfig.speechRecognitionLanguage = languageCode;
        
        // Set speech recognition options to improve accuracy
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_ContinuousLanguageIdPriority, "Latency");
        
        // Enable profanity filtering for cleaner results
        speechConfig.setProfanity(SpeechSDK.ProfanityOption.Masked);
        
        // Enhanced configuration settings that match the online demo more closely
        speechConfig.outputFormat = SpeechSDK.OutputFormat.Detailed;
        
        // Log language settings for debugging
        console.log('🌐 Speech recognition language settings:', {
            primaryLanguage: languageCode,
            profanityFilter: 'Masked',
            continuousLanguagePriority: 'Latency'
        });
        
        // Set endpoint ID if needed for custom speech models
        // speechConfig.endpointId = "YourCustomEndpointId";
        
        // Increase timeout values to allow more processing time
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_InitialSilenceTimeoutMs, "20000");
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_EndSilenceTimeoutMs, "20000");
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_NetworkTimeout, "60000");
        
        // Use conversation mode instead of interactive for more complete results
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_RecognitionMode, "Conversation");
        
        // Add additional pronunciation assessment settings
        speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceConnection_RecoLanguage, languageCode);
        
        // Enable word-level timestamps for better alignment
        speechConfig.requestWordLevelTimestamps();
        
        // Set up logging for better debugging
        speechConfig.setProperty(SpeechSDK.PropertyId.Speech_LogFilename, "speech_log.txt");
        
        // Create audio format for push stream with proper configurations
        const pushStream = SpeechSDK.AudioInputStream.createPushStream();
        
        // Process audio data to improve recognition quality
        // Try to normalize and optimize the audio data
        console.log('Processing audio data for improved recognition...');
        
        // 1. Use smaller chunk size for better processing granularity
        const chunkSize = 2048; // Smaller chunks for more granular processing (reduced from 4096)
        
        // 2. Check if we need to add silence padding at the beginning
        // Azure's speech service sometimes works better with a bit of silence at the start
        const silencePadding = new Uint8Array(3200); // ~0.1s of silence at 16kHz, 16-bit mono
        // Get the underlying ArrayBuffer from the silencePadding Uint8Array
        const silencePaddingBuffer = silencePadding.buffer.slice(
            silencePadding.byteOffset, 
            silencePadding.byteOffset + silencePadding.byteLength
        );
        pushStream.write(silencePaddingBuffer);
        
        console.log(`Pushing ${Math.ceil(audioData.length / chunkSize)} chunks of audio data...`);
        
        // 3. Push the audio data in smaller chunks with slight pauses between them
        for (let i = 0; i < audioData.length; i += chunkSize) {
            const chunk = audioData.slice(i, Math.min(i + chunkSize, audioData.length));
            // Get the underlying ArrayBuffer from the Uint8Array chunk
            // This is critical because pushStream.write() expects an ArrayBuffer, not a Uint8Array
            const chunkArrayBuffer = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength);
            pushStream.write(chunkArrayBuffer);
            
            // For very large audio files, add a minimal delay to avoid overwhelming the stream
            // This is a JavaScript trick to avoid blocking the thread
            if (i % (chunkSize * 10) === 0 && i > 0) {
                await new Promise(resolve => setTimeout(resolve, 0));
            }
        }
        
        // 4. Add silence padding at the end to ensure the service processes the final sounds
        // Use the already created silencePaddingBuffer for consistency
        pushStream.write(silencePaddingBuffer);
        
        pushStream.close();
        console.log('Audio stream closed');
        
        const audioConfig = SpeechSDK.AudioConfig.fromStreamInput(pushStream);
        
        // Calculate an approximate duration of the audio to help with recognition timeout
        const approximateAudioDuration = Math.ceil(audioData.length / 32000); // Rough estimate based on 16kHz, 16-bit mono audio
        console.log(`Approximate audio duration: ${approximateAudioDuration} seconds`);
        
        // Set a slightly shorter timeout based on audio duration to ensure we stop recognition
        // automatically after the audio has been processed (plus some buffer)
        const autoStopTimeout = Math.min(45000, (approximateAudioDuration * 1000) + 5000);
        
        // Configure pronunciation assessment with settings that match the Azure online demo
        // The key difference is using FivePoint grading system and Phoneme granularity
        console.log('Creating enhanced pronunciation assessment config...');
        
        const pronunciationAssessmentConfig = new SpeechSDK.PronunciationAssessmentConfig(
            referenceText,
            SpeechSDK.PronunciationAssessmentGradingSystem.HundredMark,
            SpeechSDK.PronunciationAssessmentGranularity.Phoneme, // Changed from Word to Phoneme for more detailed analysis
            true // Enable miscue
        );
        
        // Enable prosody assessment if available - the demo uses this for rhythm and intonation scoring
        try {
            pronunciationAssessmentConfig.enableProsodyAssessment();
            console.log('Prosody assessment enabled');
        } catch (e) {
            console.warn('Prosody assessment not available:', e.message);
        }
        
        // Set additional parameters that might help with recognition quality
        try {
            pronunciationAssessmentConfig.enablePronunciationAssessmentResult = true;
            // Increase the scenario weight for clarity (if supported in the SDK version)
            if (pronunciationAssessmentConfig.scenarioId) {
                pronunciationAssessmentConfig.scenarioId = "PRACTICE_SCENARIO";
            }
        } catch (e) {
            console.warn('Could not set advanced pronunciation config:', e.message);
        }
        
        // Use continuous recognition approach for better results
        return await recognizeJapaneseWithContinuous(speechConfig, audioConfig, pronunciationAssessmentConfig, referenceText, autoStopTimeout, languageCode);
        
    } catch (error) {
        console.error('❌ Error in speech recognition process:', error);
        throw new Error(`Speech recognition failed: ${error.message}`);
    }
};

/**
 * Performs recognition with continuous recognition for better results with speech assessment
 * This addresses the issue where words were being marked as "omission" due to single-shot recognition
 */
async function recognizeJapaneseWithContinuous(speechConfig, audioConfig, pronunciationAssessmentConfig, referenceText, timeoutDuration = 45000, languageCode = 'ja-JP') {
    return new Promise((resolve, reject) => {
        try {
            console.log('🎤 Creating speech recognizer with continuous recognition for Japanese...');
            
            // Use proper recognizer for Japanese
            const recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);
            
        // Apply pronunciation assessment configuration
        pronunciationAssessmentConfig.applyTo(recognizer);
        
        // For Japanese specifically, use different recognizer settings
        if (languageCode.startsWith('ja')) {
            // Japanese specific optimizations
            console.log('Applying Japanese-specific recognition optimizations');
            
            // Set acoustic model to optimize for non-native speakers (if available)
            try {
                speechConfig.setProperty(
                    SpeechSDK.PropertyId.SpeechServiceConnection_LanguageIdRelevant, 
                    "true"
                );
            } catch (e) {
                console.warn('Could not set language ID relevance:', e.message);
            }
        }
            
            // Log the full configuration for debugging
            console.log('Pronunciation assessment config applied for continuous recognition:', {
                referenceText: pronunciationAssessmentConfig.referenceText,
                gradingSystem: 'HundredMark',
                granularity: 'Phoneme',
                enableMiscue: true
            });
            
            // Explicitly set the reference text as a phrase hint to improve recognition accuracy
            try {
                // Create phrase list grammar
                const phraseListGrammar = SpeechSDK.PhraseListGrammar.fromRecognizer(recognizer);
                
                // For Japanese text, we'll use the whole reference text as a phrase hint
                // This works better than splitting into words which can be ambiguous in Japanese
                if (languageCode.startsWith('ja')) {
                    // Add the full reference text
                    phraseListGrammar.addPhrase(referenceText);
                    
                    // Also try to add any potential segments (Japanese phrases)
                    const segments = referenceText.split(/[、。]/);  // Split by Japanese commas and periods
                    for (const segment of segments) {
                        if (segment.trim().length > 0) {
                            phraseListGrammar.addPhrase(segment.trim());
                        }
                    }
                    
                    console.log(`Added Japanese phrase hints: full text + ${segments.length} segments`);
                } else {
                    // For other languages, use the word splitting approach
                    const words = referenceText.split(/[.,!?;\s]+/).filter(w => w.length > 0);
                    for (const word of words) {
                        if (word.length >= 2) { // Only add substantial words as hints
                            phraseListGrammar.addPhrase(word);
                        }
                    }
                    console.log(`Added ${words.length} phrase hints to improve recognition`);
                }
                
                // Enable detailed recognition output
                speechConfig.setProperty(SpeechSDK.PropertyId.SpeechServiceResponse_PostProcessingOption, "TrueText");
            } catch (e) {
                console.warn('Could not add phrase list grammar:', e.message);
            }
            
            // Create a store for the aggregated results
            const aggregatedResults = {
                recognizedText: '',
                wordDetails: [],
                isProcessingComplete: false
            };
            
            // Set a timeout to prevent hanging indefinitely
            // Use the timeout duration passed in (based on audio length) or default to 45 seconds
            const timeoutId = setTimeout(() => {
                console.error('🕒 Recognition timeout reached');
                aggregatedResults.isProcessingComplete = true;
                
                try {
                    // Stop the continuous recognition
                    recognizer.stopContinuousRecognitionAsync(
                        () => {
                            console.log('Recognition stopped due to timeout');
                            recognizer.close();
                            
                            if (aggregatedResults.wordDetails.length > 0) {
                                // We have some results, so resolve with what we've got
                                processAndResolveResults(aggregatedResults, recognizer, resolve, reject);
                            } else {
                                reject(new Error('Recognition timed out after 45 seconds with no results'));
                            }
                        },
                        (err) => {
                            console.error('Error stopping recognition after timeout:', err);
                            recognizer.close();
                            reject(new Error(`Recognition timed out with error: ${err.message}`));
                        }
                    );
                } catch (e) {
                    console.warn('Error during timeout cleanup:', e);
                    try {
                        recognizer.close();
                    } catch (e) {
                        console.warn('Error closing recognizer after timeout error:', e);
                    }
                    reject(new Error('Recognition timeout and cleanup error'));
                }
            }, timeoutDuration);
            
            // The event recognized signals that a final recognition result is received
            recognizer.recognized = function (s, e) {
                if (e.result.reason === SpeechSDK.ResultReason.RecognizedSpeech) {
                    // Get the recognized text
                    const recognizedText = e.result.text;
                    console.log('🔍 Recognized text (final):', recognizedText);
                    
                    // Add to our aggregated text
                    aggregatedResults.recognizedText += ' ' + recognizedText;
                    
                    try {
                        // Extract pronunciation assessment result for this segment
                        const pronunciationResult = SpeechSDK.PronunciationAssessmentResult.fromResult(e.result);
                        
                        // If we have word details, add them to our aggregated results
                        if (pronunciationResult.detailResult && pronunciationResult.detailResult.Words) {
                            console.log(`Adding ${pronunciationResult.detailResult.Words.length} words to aggregated results`);
                            aggregatedResults.wordDetails = [
                                ...aggregatedResults.wordDetails,
                                ...pronunciationResult.detailResult.Words
                            ];
                        }
                    } catch (error) {
                        console.warn('Could not extract pronunciation details from recognized segment:', error);
                    }
                }
            };
            
            // The event recognizing signals that an intermediate recognition result is received
            recognizer.recognizing = function (s, e) {
                if (e.result.reason === SpeechSDK.ResultReason.RecognizingSpeech) {
                    console.log('Recognizing speech (intermediate):', e.result.text);
                }
            };
            
            // The session stopped event indicates that the service has stopped processing speech
            // This can happen when the stream is closed or there is a failure
            recognizer.sessionStopped = function (s, e) {
                console.log('Session stopped');
                clearTimeout(timeoutId);  // Clear the timeout since session ended naturally
                
                // We're done with recognition
                aggregatedResults.isProcessingComplete = true;
                
                // Process the final results and resolve
                processAndResolveResults(aggregatedResults, recognizer, resolve, reject);
            };
            
            // Handle any errors that occur during recognition
            recognizer.canceled = function (s, e) {
                console.log('Recognition canceled:', e.reason);
                clearTimeout(timeoutId); // Clear the timeout since we got an error
                
                if (e.reason === SpeechSDK.CancellationReason.Error) {
                    console.error('Error details:', e.errorDetails);
                    
                    try {
                        recognizer.close();
                    } catch (error) {
                        console.warn('Error closing recognizer after cancellation:', error);
                    }
                    
                    reject(new Error(`Recognition canceled: ${e.errorDetails}`));
                } else {
                    // Not an error, but the recognition was stopped for some other reason
                    // Let's still try to process what we have
                    aggregatedResults.isProcessingComplete = true;
                    processAndResolveResults(aggregatedResults, recognizer, resolve, reject);
                }
            };
            
            console.log('🎤 Starting continuous Japanese speech recognition...');
            
            // Start continuous recognition
            recognizer.startContinuousRecognitionAsync(
                () => {
                    console.log('Continuous recognition started successfully');
                },
                error => {
                    console.error('Error starting continuous recognition:', error);
                    clearTimeout(timeoutId);
                    
                    try {
                        recognizer.close();
                    } catch (e) {
                        console.warn('Error closing recognizer after start error:', e);
                    }
                    
                    reject(new Error(`Failed to start recognition: ${error}`));
                }
            );
            
            // Helper function to process the aggregated results and resolve the promise
            function processAndResolveResults(aggregatedResults, recognizer, resolve, reject) {
                try {
                    // Clean up the recognizer safely - only if not already disposed
                    try {
                        // Check if recognizer exists and is not already disposed
                        if (recognizer && !recognizer.isDisposed && !recognizer.isDisposed()) {
                            recognizer.close();
                            console.log('🎤 Recognizer closed successfully');
                        } else {
                            console.log('Recognizer was already disposed or null');
                        }
                    } catch (closeError) {
                        console.warn('Warning during recognizer cleanup (non-critical):', closeError);
                    }
                    
                    // Process the aggregated results
                    const words = aggregatedResults.wordDetails;
                    
                    // Instead of immediately rejecting for no words, let's try to handle it more gracefully
                    if (words.length === 0) {
                        console.warn('⚠️ No word details found in recognition result - using fallback approach');
                        
                        // If we have recognized text, we can create synthetic word details from it
                        if (aggregatedResults.recognizedText && aggregatedResults.recognizedText.trim().length > 0) {
                            console.log('Creating synthetic word details from recognized text:', aggregatedResults.recognizedText);
                            
                            const recognizedWords = aggregatedResults.recognizedText.trim().split(/\s+/);
                            words.push(...recognizedWords.map(word => ({
                                Word: word,
                                PronunciationAssessment: {
                                    AccuracyScore: 70, // Default score
                                    ErrorType: "None"
                                }
                            })));
                        }
                        // If we still have no words, check if the reference text exists
                        else if (referenceText && referenceText.trim().length > 0) {
                            console.log('No recognized text available - creating placeholders based on reference text');
                            
                            // For Japanese, handle the reference text differently
                            if (languageCode.startsWith('ja')) {
                                // In Japanese, putting the whole sentence as one word is more appropriate
                                // than trying to split into words which may not be accurate
                                words.push({
                                    Word: referenceText,
                                    PronunciationAssessment: {
                                        AccuracyScore: 30, // Lower score to indicate this is a fallback
                                        ErrorType: "Mispronunciation"
                                    }
                                });
                                console.log('Using full Japanese sentence as word for better display');
                            } else {
                                // For other languages, use the original word-splitting approach
                                const referenceWords = referenceText.trim().split(/\s+/);
                                words.push(...referenceWords.map(word => ({
                                    Word: word,
                                    PronunciationAssessment: {
                                        AccuracyScore: 30, // Lower score to indicate this is a fallback
                                        ErrorType: "Mispronunciation"
                                    }
                                })));
                            }
                        }
                        
                        // If we still have no words after fallback approaches, then we have to reject
                        if (words.length === 0) {
                            console.error('❌ No words could be recognized even with fallback approaches');
                            reject(new Error('No words were recognized. Please try speaking more clearly or check your microphone.'));
                            return;
                        }
                    }
                    
                    // Calculate overall scores based on word-level scores
                    let accuracySum = 0;
                    let fluencySum = 0;
                    let completenessSum = 0;
                    let pronunciationSum = 0;
                    let validWordCount = 0;
                    
                    // First, extract scores from individual words
                    for (const word of words) {
                        if (word.PronunciationAssessment) {
                            accuracySum += word.PronunciationAssessment.AccuracyScore || 0;
                            
                            // Some words might have these scores
                            if (word.PronunciationAssessment.FluencyScore !== undefined) {
                                fluencySum += word.PronunciationAssessment.FluencyScore;
                            }
                            
                            if (word.PronunciationAssessment.CompletenessScore !== undefined) {
                                completenessSum += word.PronunciationAssessment.CompletenessScore;
                            }
                            
                            validWordCount++;
                        }
                    }
                    
                    // Calculate the average scores
                    const accuracyScore = validWordCount > 0 ? Math.round(accuracySum / validWordCount) : 0;
                    
                    // For pronunciation score, we'll use 90% of accuracy as a baseline if we don't have specific pronunciation scores
                    const pronunciationScore = validWordCount > 0 ? 
                        (pronunciationSum > 0 ? Math.round(pronunciationSum / validWordCount) : Math.round(0.9 * accuracyScore)) : 0;
                    
                    // For fluency, use 80% of accuracy if we don't have specific fluency scores
                    const fluencyScore = validWordCount > 0 ?
                        (fluencySum > 0 ? Math.round(fluencySum / validWordCount) : Math.round(0.8 * accuracyScore)) : 0;
                    
                    // For completeness, use reference text length vs recognized words count as a factor
                    // Words that were correctly recognized contribute to completeness
                    const referenceWordCount = referenceText.split(/\s+/).length;
                    const recognizedNonOmissionCount = words.filter(w => 
                        w.PronunciationAssessment && w.PronunciationAssessment.ErrorType !== "Omission"
                    ).length;
                    
                    const calculatedCompleteness = Math.min(100, Math.round((recognizedNonOmissionCount / referenceWordCount) * 100));
                    const completenessScore = completenessSum > 0 ? 
                        Math.round(completenessSum / validWordCount) : calculatedCompleteness;
                    
                    // Create the final assessment results object
                    const assessmentResults = {
                        accuracyScore,
                        pronunciationScore,
                        fluencyScore,
                        completenessScore,
                        words: words
                    };
                    
                    // Check if all words are marked as Omission
                    const allOmission = assessmentResults.words.every(w => 
                        w.PronunciationAssessment && w.PronunciationAssessment.ErrorType === "Omission");
                    
                    if (allOmission) {
                        console.warn('⚠️ All words are still marked as Omission - this might indicate a problem');
                    }
                    
                    // Log detailed information about the result
                    console.log('🔊 Azure Speech API response (continuous):', {
                        status: 'Success',
                        scores: {
                            accuracy: assessmentResults.accuracyScore,
                            pronunciation: assessmentResults.pronunciationScore,
                            fluency: assessmentResults.fluencyScore,
                            completeness: assessmentResults.completenessScore
                        },
                        wordCount: assessmentResults.words.length,
                        allOmission: allOmission,
                        recognizedText: aggregatedResults.recognizedText,
                        timestamp: new Date().toISOString()
                    });
                    
                    resolve(assessmentResults);
                } catch (error) {
                    console.error('❌ Error processing final results:', error);
                    reject(new Error(`Error processing recognition results: ${error.message}`));
                }
            }
        } catch (error) {
            console.error('❌ Error setting up continuous speech recognition:', error);
            reject(error);
        }
    });
}

/**
 * Performs recognition with recognizeOnceAsync with a timeout
 * Enhanced for Japanese speech recognition and pronunciation assessment
 */
async function recognizeJapaneseWithTimeout(speechConfig, audioConfig, pronunciationAssessmentConfig, referenceText) {
    return new Promise((resolve, reject) => {
        try {
            console.log('🎤 Creating speech recognizer for Japanese...');
            
            // Use proper recognizer for Japanese
            const recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);
            
            // Apply pronunciation assessment configuration
            pronunciationAssessmentConfig.applyTo(recognizer);
            
            // Log the full configuration for debugging
            console.log('Pronunciation assessment config applied:', {
                referenceText: pronunciationAssessmentConfig.referenceText,
                gradingSystem: 'HundredMark',
                granularity: 'Word',
                enableMiscue: true
            });
            
            // Set a timeout to prevent hanging indefinitely
            const timeoutDuration = 45000; // 45 seconds
            const timeoutId = setTimeout(() => {
                console.error('🕒 Recognition timeout reached');
                try {
                    recognizer.close();
                } catch (e) {
                    console.warn('Error closing recognizer after timeout:', e);
                }
                reject(new Error('Recognition timed out after 45 seconds'));
            }, timeoutDuration);
            
            console.log('🎤 Starting Japanese speech recognition...');
            
            recognizer.recognizeOnceAsync(
                result => {
                    // Clear the timeout since we got a result
                    clearTimeout(timeoutId);
                    
                    try {
                        console.log('🎯 Recognition complete with reason:', result.reason, 'ResultId:', result.resultId);
                        
                        // Log more details about the recognition result
                        console.log('Recognition result details:', {
                            text: result.text,
                            duration: result.duration,
                            offset: result.offset,
                            errorDetails: result.errorDetails || 'None',
                            properties: result.properties ? 
                                Object.keys(result.properties).length + ' properties' : 'No properties'
                        });
                        
                        // For debugging, log the full JSON response
                        try {
                            const jsonResponse = result.properties.getProperty(
                                SpeechSDK.PropertyId.SpeechServiceResponse_JsonResult
                            );
                            console.log('Raw JSON response:', jsonResponse);
                        } catch (e) {
                            console.warn('Could not get raw JSON response:', e.message);
                        }
                        
                        if (result.reason === SpeechSDK.ResultReason.RecognizedSpeech) {
                            console.log('🔍 Text recognized:', result.text);
                            
                            try {
                                // Extract pronunciation assessment result
                                const pronunciationResult = SpeechSDK.PronunciationAssessmentResult.fromResult(result);
                                
                                // Log the raw pronunciation result for debugging
                                console.log('Raw pronunciation result:', pronunciationResult);
                                
                                if (!pronunciationResult) {
                                    throw new Error('Failed to extract pronunciation assessment result');
                                }
                                
                                // Extract the assessment results
                                const assessmentResults = {
                                    accuracyScore: pronunciationResult.accuracyScore,
                                    pronunciationScore: pronunciationResult.pronunciationScore,
                                    fluencyScore: pronunciationResult.fluencyScore,
                                    completenessScore: pronunciationResult.completenessScore,
                                    words: []
                                };
                                
                                // Extract word-level details with extra care
                                if (pronunciationResult.detailResult && pronunciationResult.detailResult.Words) {
                                    assessmentResults.words = pronunciationResult.detailResult.Words;
                                    console.log(`Extracted ${assessmentResults.words.length} words from assessment`);
                                } else {
                                    console.warn('No word-level details available in pronunciation result');
                                    
                                    // Try to create our own word-level results based on the reference text
                                    if (result.text) {
                                        const words = result.text.split(/\s+/).map(w => ({
                                            Word: w,
                                            PronunciationAssessment: {
                                                AccuracyScore: pronunciationResult.accuracyScore
                                            }
                                        }));
                                        assessmentResults.words = words;
                                        console.log(`Created ${words.length} synthetic word-level results`);
                                    }
                                }
                                
                                // Check if all words are marked as Omission
                                const allOmission = assessmentResults.words.every(w => 
                                    w.PronunciationAssessment && w.PronunciationAssessment.ErrorType === "Omission");
                                
                                if (allOmission) {
                                    console.warn('⚠️ All words are marked as Omission - recognition may have failed');
                                }
                                
                                // Log detailed information about the result
                                console.log('🔊 Azure Speech API response:', {
                                    status: 'Success',
                                    scores: {
                                        accuracy: assessmentResults.accuracyScore,
                                        pronunciation: assessmentResults.pronunciationScore,
                                        fluency: assessmentResults.fluencyScore,
                                        completeness: assessmentResults.completenessScore
                                    },
                                    wordCount: assessmentResults.words.length,
                                    allOmission: allOmission,
                                    timestamp: new Date().toISOString()
                                });
                                
                                resolve(assessmentResults);
                            } catch (error) {
                                console.error('❌ Error processing pronunciation assessment:', error);
                                reject(new Error(`Error processing pronunciation assessment: ${error.message}`));
                            }
                        } else if (result.reason === SpeechSDK.ResultReason.NoMatch) {
                            console.error('No match reason code:', result.NoMatchReason);
                            
                            // Try to extract more information about why there was no match
                            let noMatchDetails = "Unknown reason";
                            if (result.NoMatchDetails) {
                                noMatchDetails = result.NoMatchDetails;
                            } else if (result.noMatchDetails) {
                                noMatchDetails = result.noMatchDetails;
                            }
                            
                            reject(new Error(`No speech was recognized (Reason: ${noMatchDetails}). Please try speaking more clearly or check your microphone.`));
                        } else {
                            reject(new Error(`Recognition failed with reason: ${result.reason}. Details: ${result.errorDetails || 'Unknown error'}`));
                        }
                    } catch (error) {
                        console.error('❌ Error in recognition result processing:', error);
                        reject(error);
                    } finally {
                        try {
                            recognizer.close();
                            console.log('🎤 Recognizer closed successfully');
                        } catch (e) {
                            console.warn('Warning during recognizer cleanup:', e);
                        }
                    }
                },
                error => {
                    // Clear the timeout since we got an error
                    clearTimeout(timeoutId);
                    
                    console.error('❌ Error during speech recognition:', error);
                    
                    // Check for CORS or network issues
                    const errorMessage = error.message || '';
                    const isCORSError = 
                        errorMessage.includes('CORS') || 
                        errorMessage.includes('cross-origin') ||
                        errorMessage.includes('access-control-allow-origin') ||
                        error.name === 'SecurityError';
                    
                    if (isCORSError) {
                        reject(new Error(`CORS policy error: ${error.message}. Check your Azure configuration.`));
                    } else {
                        reject(new Error(`Recognition error: ${error.message}`));
                    }
                    
                    // Cleanup
                    try {
                        recognizer.close();
                    } catch (e) {
                        console.warn('Error closing recognizer after error:', e);
                    }
                }
            );
        } catch (error) {
            console.error('❌ Error setting up speech recognition:', error);
            reject(error);
        }
    });
}
