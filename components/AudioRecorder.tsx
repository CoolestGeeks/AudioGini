import React, { useState, useRef } from 'react';

interface AudioRecorderProps {
  onRecordingComplete: (file: File) => void;
  onClear: () => void;
}

// --- ICONS ---

const StopIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M8 6h8v8H8z"></path>
    </svg>
);

const MicIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
      <path d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4z"/>
      <path fillRule="evenodd" d="M10 18a7 7 0 007-7h-2a5 5 0 01-5 5v2zM3 11a7 7 0 007 7v-2a5 5 0 01-5-5H3z" clipRule="evenodd"/>
      <path d="M13 11a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
);

const DesktopIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M3 5a2 2 0 012-2h10a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm2-2a1 1 0 00-1 1v6a1 1 0 001 1h10a1 1 0 001-1V5a1 1 0 00-1-1H5z" clipRule="evenodd" />
      <path d="M4 14a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1z" />
    </svg>
 );

const CombinedIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor">
        <path d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4z" />
        <path d="M13 11a3 3 0 11-6 0 3 3 0 016 0z" />
        <path fillRule="evenodd" d="M2 5a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V5zm14 0H4v8h12V5z" clipRule="evenodd" style={{ opacity: 0.4 }} transform="translate(0, 2)" />
        <path d="M6 16a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1z" style={{ opacity: 0.4 }} transform="translate(0, 2)" />
    </svg>
);

// --- COMPONENT ---

interface AudioSourceRefs {
    micStream?: MediaStream;
    displayStream?: MediaStream;
    audioContext?: AudioContext;
}

const AudioRecorder: React.FC<AudioRecorderProps> = ({ onRecordingComplete, onClear }) => {
  const [recordingStatus, setRecordingStatus] = useState<'choosing' | 'recording' | 'finished'>('choosing');
  const [audioURL, setAudioURL] = useState<string | null>(null);
  const [timer, setTimer] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const sourceRefs = useRef<AudioSourceRefs | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanupStreams = () => {
    if (sourceRefs.current) {
        sourceRefs.current.micStream?.getTracks().forEach(track => track.stop());
        sourceRefs.current.displayStream?.getTracks().forEach(track => track.stop());
        if (sourceRefs.current.audioContext?.state !== 'closed') {
           sourceRefs.current.audioContext?.close().catch(console.error);
        }
        sourceRefs.current = null;
    }
  };

  const startRecording = async (source: 'mic' | 'system' | 'combined') => {
    setError(null);
    if (!("MediaRecorder" in window)) {
        setError("The MediaRecorder API is not supported in your browser.");
        return;
    }

    let stream: MediaStream | null = null;
    let micStream: MediaStream | null = null;
    let displayStream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;

    try {
        if (source === 'mic' || source === 'combined') {
            if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone recording is not supported.");
            micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        if (source === 'system' || source === 'combined') {
            if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("System audio recording is not supported.");
            displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
            if (displayStream.getAudioTracks().length === 0) {
                displayStream.getTracks().forEach(track => track.stop()); // Stop video track
                throw new Error("System audio not shared. Please check the 'Share audio' option.");
            }
        }
        
        if (source === 'combined' && micStream && displayStream) {
            audioContext = new AudioContext();
            const micSourceNode = audioContext.createMediaStreamSource(micStream);
            const displaySourceNode = audioContext.createMediaStreamSource(displayStream);
            const destinationNode = audioContext.createMediaStreamDestination();
            
            micSourceNode.connect(destinationNode);
            displaySourceNode.connect(destinationNode);

            stream = destinationNode.stream;
            displayStream.getVideoTracks().forEach(track => track.stop());
            sourceRefs.current = { micStream, displayStream, audioContext };
        } else if (source === 'mic' && micStream) {
            stream = micStream;
            sourceRefs.current = { micStream };
        } else if (source === 'system' && displayStream) {
            stream = displayStream;
            sourceRefs.current = { displayStream };
        } else {
             throw new Error("Failed to acquire the necessary media streams.");
        }

        setRecordingStatus('recording');
        setTimer(0);
        timerIntervalRef.current = setInterval(() => setTimer(prev => prev + 1), 1000);

        const mimeType = 'audio/ogg; codecs=opus';
        const options = MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : {};
        const recorder = new MediaRecorder(stream, options);
        mediaRecorder.current = recorder;
        audioChunks.current = [];

        recorder.ondataavailable = event => event.data.size > 0 && audioChunks.current.push(event.data);
        recorder.onstop = () => {
          const mime = mediaRecorder.current?.mimeType || 'audio/ogg';
          const audioBlob = new Blob(audioChunks.current, { type: mime });
          const url = URL.createObjectURL(audioBlob);
          setAudioURL(url);
          setRecordingStatus('finished');
          onRecordingComplete(new File([audioBlob], "recording.ogg", { type: mime }));
        };
        recorder.start();

    } catch (err) {
        cleanupStreams();
        micStream?.getTracks().forEach(track => track.stop());
        displayStream?.getTracks().forEach(track => track.stop());
        if (err instanceof Error) {
            setError(err.name === 'NotAllowedError' ? `Permission Denied. Please allow access and try again.` : err.message);
        } else {
            setError("An unknown error occurred while starting recording.");
        }
        console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current?.state === "recording") mediaRecorder.current.stop();
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = null;
    cleanupStreams();
  };

  const resetRecording = () => {
    stopRecording();
    setAudioURL(null);
    setRecordingStatus('choosing');
    setTimer(0);
    setError(null);
    onClear();
  };
  
  const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  
  const renderContent = () => {
    if (error) {
        return (
            <div className="flex flex-col items-center justify-center text-center">
                <p className="text-red-400">{error}</p>
                <button onClick={() => { setError(null); setRecordingStatus('choosing'); }} className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors">
                    Try Again
                </button>
            </div>
        );
    }
    
    if (recordingStatus === 'finished' && audioURL) {
        return (
            <div className="flex flex-col items-center justify-center space-y-4 w-full">
                <p className="text-lg text-gray-300">Recording complete. Press "Transcribe Audio" below.</p>
                <audio src={audioURL} controls className="w-full rounded-lg" />
                <button onClick={resetRecording} className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-md transition-colors">
                    Record New Audio
                </button>
            </div>
        );
    }
    
    if (recordingStatus === 'recording') {
        return (
            <div className="flex flex-col items-center justify-center space-y-4">
                <button
                    onClick={stopRecording}
                    className="relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-offset-gray-800 bg-red-600 hover:bg-red-700 focus:ring-red-500"
                    aria-label='Stop Recording'
                >
                    <StopIcon className="w-8 h-8 text-white" />
                </button>
                <div className="text-center">
                    <p className="text-lg font-medium text-gray-200">{formatTime(timer)}</p>
                    <p className="text-sm text-gray-400">Recording...</p>
                </div>
            </div>
        );
    }
    
    if (recordingStatus === 'choosing') {
        const sourceButtonClasses = "w-full text-center px-4 py-3 font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed transition-colors duration-300 flex items-center justify-center gap-2";

        return (
            <div className="flex flex-col items-center justify-center h-full w-full">
                <p className="text-lg font-medium text-gray-300 mb-5">Choose recording source</p>
                <div className="flex flex-col md:flex-row gap-3 w-full max-w-md">
                    <button onClick={() => startRecording('mic')} className={sourceButtonClasses}>
                        <MicIcon className="w-5 h-5" />
                        <span>Microphone</span>
                    </button>
                    <button onClick={() => startRecording('system')} className={sourceButtonClasses}>
                        <DesktopIcon className="w-5 h-5" />
                        <span>System</span>
                    </button>
                     <button onClick={() => startRecording('combined')} className={sourceButtonClasses}>
                        <CombinedIcon className="w-5 h-5" />
                        <span>Mic + System</span>
                    </button>
                </div>
                <p className="text-xs text-gray-500 mt-4 text-center px-4">
                   Select "Mic + System" to record your voice and computer audio together.
                </p>
            </div>
        );
    }

    return null;
  }

  return (
    <div className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-600 border-dashed rounded-lg bg-gray-700 p-4">
        {renderContent()}
    </div>
  );
};

export default AudioRecorder;