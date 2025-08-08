
import React, { useState, useCallback } from 'react';
import FileUpload from './components/FileUpload';
import TextEditor from './components/TextEditor';
import Spinner from './components/Spinner';
import AudioRecorder from './components/AudioRecorder';
import { transcribeAudio } from './services/geminiService';
import { TranscriptionStatus } from './types';

type Mode = 'upload' | 'record';

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [transcribedText, setTranscribedText] = useState('');
  const [status, setStatus] = useState<TranscriptionStatus>(TranscriptionStatus.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('upload');

  const resetState = useCallback(() => {
    setFile(null);
    setTranscribedText('');
    setError(null);
    setStatus(TranscriptionStatus.IDLE);
  }, []);

  const handleFileSelect = useCallback((selectedFile: File | null) => {
    resetState();
    setFile(selectedFile);
  }, [resetState]);
  
  const handleRecordingComplete = useCallback((recordedFile: File) => {
    resetState();
    setFile(recordedFile);
  }, [resetState]);

  const switchMode = (newMode: Mode) => {
    if (mode !== newMode) {
      setMode(newMode);
      resetState();
    }
  };

  const handleTranscribe = async () => {
    if (!file) {
      setError('Please select a file or make a recording first.');
      return;
    }

    setStatus(TranscriptionStatus.PROCESSING);
    setError(null);
    setTranscribedText('');

    try {
      const result = await transcribeAudio(file);
      // A simple check if the result contains an error message from the service
      if (result.toLowerCase().includes('error')) {
          throw new Error(result);
      }
      setTranscribedText(result);
      setStatus(TranscriptionStatus.SUCCESS);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(errorMessage);
      setStatus(TranscriptionStatus.ERROR);
    }
  };

  const getStatusMessage = () => {
    switch (status) {
      case TranscriptionStatus.PROCESSING:
        return (
          <div className="flex items-center text-blue-300">
            <Spinner className="text-blue-300" />
            <span className="ml-2">Transcribing, please wait...</span>
          </div>
        );
      case TranscriptionStatus.SUCCESS:
        return <div className="text-green-400">Transcription successful!</div>;
      case TranscriptionStatus.ERROR:
        return <div className="text-red-400">Error: {error}</div>;
      default:
        return null;
    }
  };
  
  const modeButtonClasses = (isActive: boolean) => 
    `w-full py-2 text-sm font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      isActive ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
    }`;


  return (
    <div className="bg-gray-900 min-h-screen text-white flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-2xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-300">
            رونویس صوتی فارسی
          </h1>
          <p className="mt-2 text-lg text-gray-400">
            Persian Audio Transcriber
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Upload an OGG file or record audio to get a text transcription.
          </p>
        </header>

        <main className="space-y-6">
          <div className="flex items-center justify-center p-1 space-x-2 bg-gray-800 rounded-lg">
            <button onClick={() => switchMode('upload')} className={modeButtonClasses(mode === 'upload')}>Upload File</button>
            <button onClick={() => switchMode('record')} className={modeButtonClasses(mode === 'record')}>Record Audio</button>
          </div>

          {mode === 'upload' ? (
            <FileUpload onFileSelect={handleFileSelect} selectedFile={file} />
          ) : (
            <AudioRecorder onRecordingComplete={handleRecordingComplete} onClear={resetState} />
          )}

          {file && (
            <button
              onClick={handleTranscribe}
              disabled={status === TranscriptionStatus.PROCESSING}
              className="w-full flex items-center justify-center py-3 px-5 text-lg font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed disabled:text-gray-400 transition-colors duration-300"
            >
              {status === TranscriptionStatus.PROCESSING ? (
                <>
                  <Spinner className="text-white" />
                  <span className="ml-2">Processing...</span>
                </>
              ) : (
                'Transcribe Audio'
              )}
            </button>
          )}

          <div className="min-h-[2rem] flex items-center justify-center">
             {getStatusMessage()}
          </div>

          <TextEditor text={transcribedText} />
        </main>
        
        <footer className="text-center mt-12 text-gray-600 text-sm">
            <p>Powered by Google Gemini</p>
        </footer>
      </div>
    </div>
  );
};

export default App;
