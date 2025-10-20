
import React from 'react';
import { type TranscriptSegment, type AppStatus } from '../types';

interface TranscriptionViewProps {
  status: AppStatus;
  progress: number;
  progressMessage: string;
  transcript: TranscriptSegment[];
  error: string | null;
  fileName?: string;
  onReset: () => void;
}

const SpeakerColors: { [key: string]: string } = {
  'Speaker A': 'text-sky-400',
  'Speaker B': 'text-emerald-400',
  'Speaker C': 'text-amber-400',
  'Speaker D': 'text-rose-400',
  'Speaker E': 'text-violet-400',
};
const DefaultSpeakerColor = 'text-gray-300';

const TranscriptionView: React.FC<TranscriptionViewProps> = ({
  status,
  progress,
  progressMessage,
  transcript,
  error,
  fileName,
  onReset
}) => {

  const copyToClipboard = () => {
    const textToCopy = transcript
      .map(segment => `${segment.timestamp} ${segment.speaker}: ${segment.text}`)
      .join('\n');
    navigator.clipboard.writeText(textToCopy);
  };

  if (status === 'processing') {
    return (
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-gray-200 mb-2">Transcribing...</h2>
        <p className="text-gray-400 truncate mb-6">{fileName}</p>
        <div className="w-full bg-gray-700 rounded-full h-2.5 mb-2">
          <div
            className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <p className="text-sm text-gray-400">{progressMessage}</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="text-center p-4 bg-red-900/50 border border-red-500 rounded-lg">
        <h2 className="text-xl font-bold text-red-300">Error</h2>
        <p className="text-red-300/80 mt-2">{error}</p>
        <button onClick={onReset} className="mt-4 px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-500 transition-colors">
          Try Again
        </button>
      </div>
    );
  }

  if (status === 'complete') {
    return (
      <div>
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-semibold text-gray-200">Transcription Complete</h2>
            <div>
                 <button onClick={copyToClipboard} className="mr-2 px-3 py-1.5 text-xs font-medium bg-gray-700 rounded-md hover:bg-gray-600 transition-colors">Copy</button>
                 <button onClick={onReset} className="px-3 py-1.5 text-xs font-medium bg-indigo-600 rounded-md hover:bg-indigo-500 transition-colors">New File</button>
            </div>
        </div>
        <div className="max-h-[50vh] overflow-y-auto bg-gray-900/70 p-4 rounded-lg space-y-4 font-mono text-sm">
          {transcript.length > 0 ? transcript.map((segment, index) => (
            <div key={index} className="flex items-start">
              <p className="text-gray-500 mr-4 whitespace-nowrap">{segment.timestamp}</p>
              <div>
                <span className={`font-bold mr-2 ${SpeakerColors[segment.speaker] || DefaultSpeakerColor}`}>{segment.speaker}:</span>
                <span className="text-gray-300">{segment.text}</span>
              </div>
            </div>
          )) : (
            <p className="text-gray-400">The model did not return a valid transcript.</p>
          )}
        </div>
      </div>
    );
  }

  return null;
};

export default TranscriptionView;
