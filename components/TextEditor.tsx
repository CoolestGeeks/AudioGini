
import React, { useState } from 'react';

interface TextEditorProps {
  text: string;
}

const ClipboardIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 18 20">
        <path d="M16 1h-3.278A1.992 1.992 0 0 0 11 0H7a1.993 1.993 0 0 0-1.722 1H2a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2Zm-3 14H5a1 1 0 0 1 0-2h8a1 1 0 0 1 0 2Zm0-4H5a1 1 0 0 1 0-2h8a1 1 0 0 1 0 2Zm0-4H5a1 1 0 0 1 0-2h8a1 1 0 1 1 0 2Z"/>
    </svg>
);

const CheckIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 16 12">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M1 5.917 5.724 10.5 15 1.5"/>
    </svg>
);


const TextEditor: React.FC<TextEditorProps> = ({ text }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="w-full relative">
      <label htmlFor="transcription-output" className="block mb-2 text-sm font-medium text-gray-300">
        Transcription Output
      </label>
      <textarea
        id="transcription-output"
        rows={10}
        className="block p-4 w-full text-lg text-gray-200 bg-gray-700 rounded-lg border border-gray-600 focus:ring-blue-500 focus:border-blue-500 placeholder-gray-400"
        placeholder="...متن رونویسی شده در اینجا ظاهر می شود"
        value={text}
        readOnly
        dir="rtl" // Right-to-left for Persian
      ></textarea>
      {text && (
        <button
          onClick={handleCopy}
          className="absolute top-10 right-3.5 inline-flex items-center justify-center p-2 text-gray-400 bg-gray-800 rounded-lg hover:text-gray-200 hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-all duration-200"
        >
          {copied ? (
            <CheckIcon className="w-5 h-5 text-green-500" />
          ) : (
            <ClipboardIcon className="w-5 h-5" />
          )}
          <span className="sr-only">{copied ? 'Copied!' : 'Copy'}</span>
        </button>
      )}
    </div>
  );
};

export default TextEditor;
