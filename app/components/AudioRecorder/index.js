'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { convertWebmToWav } from '../../utils/audio';

export default function AudioRecorder({ onAudioRecorded }) {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [audioBlob, setAudioBlob] = useState(null);
    const [loading, setLoading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [notification, setNotification] = useState({ show: false, message: '', type: '' });

    const mediaRecorderRef = useRef(null);
    const audioRef = useRef(null);
    const recordingChunksRef = useRef([]);
    const timerRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        const audio = audioRef.current;
        if (audio) {
            // const setAudioDuration = () => setDuration(audio.duration || 0);
            const updateProgress = () => setTimeProgress(audio.currentTime || 0);
            // audio.addEventListener('loadedmetadata', setAudioDuration);
            audio.addEventListener('timeupdate', updateProgress);
            return () => {
                // audio.removeEventListener('loadedmetadata', setAudioDuration);
                audio.removeEventListener('timeupdate', updateProgress);
            }
        }
    }, [audioBlob])

    // start recording
    const startRecording= async () => {
        try {
            setRecordingTime(0);
            // set time elapsed to 0
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1,
                    sampleRate: 44100, // Changed from 16000 - let Azure handle downsampling
                    sampleSize: 16
                }
            });

            // Use standard audio format to avoid CORS and compatibility issues
            // Try high-quality formats optimized for speech recognition
            // WAV is preferred for Azure's Japanese speech recognition
            let mediaRecorderOptions = null;
            const formats = [
                { mimeType: 'audio/wav; codecs=1', desc: 'WAV (PCM)' }, // PCM WAV is best for speech recognition
                { mimeType: 'audio/webm; codecs=opus', desc: 'WebM (Opus)' }, // Opus codec is good for voice
                { mimeType: 'audio/webm', desc: 'WebM' },
                { mimeType: 'audio/mp4', desc: 'MP4' }
            ];
            
            for (const format of formats) {
                try {
                    if (MediaRecorder.isTypeSupported(format.mimeType)) {
                        mediaRecorderOptions = { mimeType: format.mimeType };
                        console.log(`🎙️ Using ${format.desc} format (${format.mimeType})`);
                        break;
                    }
                } catch (e) {
                    console.warn(`${format.desc} format not supported`);
                }
            }
            
            try {
                mediaRecorderRef.current = mediaRecorderOptions
                    ? new MediaRecorder(stream, mediaRecorderOptions)
                    : new MediaRecorder(stream);
                console.log('🎤 MediaRecorder created with mime type:', mediaRecorderRef.current.mimeType);
            } catch (e) {
                console.warn('MediaRecorder creation error:', e);
                mediaRecorderRef.current = new MediaRecorder(stream);
            }
            
            recordingChunksRef.current = [];

            // Set up media recorder to capture higher quality chunks more frequently
            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    recordingChunksRef.current.push(event.data);
                }
            };
            
            // Start recording with a shorter timeslice for more frequent data chunks
            // This gives us higher resolution audio chunks (default is once per recording)
            mediaRecorderRef.current.start(250); // Get chunks every 250ms
            
            mediaRecorderRef.current.onstop = () => {
                // Use the same MIME type that was used for recording, or fallback to WAV
                const mimeType = mediaRecorderRef.current.mimeType || 'audio/wav';
                
                // Process the audio chunks to improve quality
                console.log(`Processing ${recordingChunksRef.current.length} audio chunks...`);
                
                // Create the audio blob with optimal audio type for speech recognition
                const audioBlob = new Blob(recordingChunksRef.current, { type: mimeType });
                
                // After creating the audioBlob:
                console.log('🎙️ Audio Quality Check:', {
                    size: `${(audioBlob.size / 1024).toFixed(2)} KB`,
                    type: audioBlob.type,
                    duration: `~${Math.ceil(audioBlob.size / 32000)} seconds`,
                    minSizeCheck: audioBlob.size > 10000 ? 'PASS' : 'FAIL - too small'
                });
                
                
                setAudioBlob(audioBlob);

                // ...after you finish recording:
                if (audioBlob.type.startsWith('audio/webm')) {
                // Convert before submitting or sending to Azure
                convertWebmToWav(audioBlob)
                    .then((wavBlob) => {
                    setAudioBlob(wavBlob);
                    onAudioRecorded(wavBlob);
                    })
                    .catch(err => {
                    console.error('Conversion to WAV failed', err);
                    // fallback: still give original blob
                    onAudioRecorded(audioBlob); 
                    });
                } else {
                // Already WAV or upload, pass as is
                setAudioBlob(audioBlob);
                onAudioRecorded(audioBlob);
                }

            }

            // Note: start() is now called above with timeslice parameter
            setIsRecording(true);

            // start timer
            timerRef.current = setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        }
        catch (error) {
            console.error('Error starting recording:' , error);
        }
    };

    // stop recording
    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            mediaRecorderRef.current.stream.getTracks().forEach(track => {
                track.stop();
            });
            setIsRecording(false);
        }
        if (timerRef.current) clearInterval(timerRef.current);
    };

    // upload audio from file input
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        processAudioFile(file);
    }
    
    // process audio file (both from file input and drag & drop)
    const processAudioFile = (file) => {
        if (!file) return;
        
        // Enhanced file logging for debugging
        console.log('📁 Uploaded File Details:', {
            name: file.name,
            type: file.type,
            size: `${(file.size / 1024).toFixed(2)} KB`,
            lastModified: new Date(file.lastModified).toISOString()
        });
        
        if (file.type.startsWith('audio/') || file.type.startsWith('video/')) {
            // Create an audio element to check if the browser can play this file
            const audio = document.createElement('audio');
            audio.src = URL.createObjectURL(file);
            
            // Check if the browser can play this format
            audio.onloadedmetadata = () => {
                console.log('🔊 Audio metadata loaded:', {
                    duration: audio.duration ? `${audio.duration.toFixed(2)}s` : 'Unknown',
                    canPlay: !audio.error,
                    channels: audio.mozChannels || 'Not available',
                    sampleRate: audio.mozSampleRate || 'Not available'
                });
                URL.revokeObjectURL(audio.src);
            };
            
            audio.onerror = () => {
                console.error('❌ Error loading audio file:', audio.error);
                URL.revokeObjectURL(audio.src);
            };
            
            setAudioBlob(file);
            onAudioRecorded(file);
            showNotification(`${file.name} uploaded successfully`, 'success');
        } else {
            console.error('Invalid file type. Please upload an audio file.');
            showNotification('Please upload a valid audio file', 'error');
        }
    }
    
    // Show notification
    const showNotification = (message, type) => {
        setNotification({ show: true, message, type });
        setTimeout(() => {
            setNotification({ show: false, message: '', type: '' });
        }, 3000);
    }
    
    // Drag and drop handlers
    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Enable drag visual feedback always
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        
        // Process dropped files regardless of existing audio
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const file = e.dataTransfer.files[0];
            processAudioFile(file);
        }
    };

    // handle audio progress
    const handleProgressChange = (e) => {
        const value = Number(e.target.value);
        if (audioRef.current) {
            audioRef.current.currentTime = value;
            setTimeProgress(value);
        }
    }

    // format time
    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        return `${mins}:${secs}`;
    };

    return (
        <>
            <h2 className="text-lg font-medium mt-5 mb-2">
                <span className="mr-2">Record or Upload Audio</span>
            </h2>
            <div 
                className={`flex flex-col items-center p-6 ${isDragging 
                    ? 'bg-gray-800 border-2 border-blue-500' 
                    : 'bg-gray-900 border border-gray-700'} 
                    rounded-lg transition-colors duration-200`}
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
                    <div className="flex flex-col items-center">

                        <button
                            onClick={isRecording ? stopRecording : startRecording}
                            className={`w-20 h-20 rounded-full flex items-center justify-center ${
                            isRecording ? 'bg-red-600' : 'bg-blue-600'
                            }`}
                        >
                            {isRecording ? (
                            <Image src="/stop.svg" alt="Pause Icon" width={32} height={32} />
                            ) : (
                            <Image src="/microphone.svg" alt="Microphone Icon" width={32} height={32} />
                            )}
                        </button>

                        <div className="mt-3 text-center">
                            {isRecording && (
                            <p className="text-red-500 mt-1">Recording: {formatTime(recordingTime)}</p>
                            )}
                        </div>
                    </div>

                    {/* <div className="flex flex-col items-center">
                        <div 
                            className={`w-24 h-24 rounded-full border-2 border-dashed 
                                ${isDragging ? 'border-blue-400 bg-blue-900 bg-opacity-20' : 'border-gray-500'} 
                                flex items-center justify-center transition-colors duration-200 cursor-pointer`}
                            onClick={() => fileInputRef.current.click()}
                        >
                            <Image 
                                src="/cloud.svg" 
                                alt="Upload Icon" 
                                width={40} 
                                height={40}
                            />
                        </div>
                        <div className="mt-3 text-center">
                            <span className="text-blue-400">Upload Audio File</span>
                            <div className="flex flex-col items-center space-y-1">
                                <button 
                                    className="text-blue-500 hover:text-blue-400"
                                    onClick={() => fileInputRef.current.click()}
                                >
                                    Browse files
                                </button>
                                <span className="text-xs text-gray-400">or drag & drop audio file here</span>
                            </div>
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="audio/*"
                                onChange={handleFileUpload}
                            />
                        </div>
                    </div> */}
                </div>
            </div>
            {/* {notification.show && (
                <div className={`mb-3 p-2 rounded-md text-sm flex justify-between items-center ${
                    notification.type === 'success' ? 'bg-green-900 bg-opacity-30 text-green-300 border border-green-700' : 
                    'bg-red-900 bg-opacity-30 text-red-300 border border-red-700'
                }`}>
                    <div className="flex items-center">
                        {notification.type === 'success' ? (
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                            </svg>
                        ) : (
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                        )}
                        {notification.message}
                    </div>
                    <button onClick={() => setNotification({ show: false, message: '', type: '' })}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
            )} */}
        </>
    )
}
