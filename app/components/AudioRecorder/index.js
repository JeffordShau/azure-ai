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
                // Already WAV, pass as is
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
                <span className="mr-2">Record Audio</span>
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
                    <div className="flex flex-col items-center justify-center">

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
                </div>
        </>
    )
}
