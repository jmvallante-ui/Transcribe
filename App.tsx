
import React, { useState, useCallback } from 'react';
import { transcribeAudio } from './services/geminiService';
import { type TranscriptSegment, type AppStatus } from './types';
import FileUpload from './components/FileUpload';
import TranscriptionView from './components/TranscriptionView';
import { chunkAudioAndConvertToBase64 } from './utils/audioUtils';

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<AppStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (selectedFile: File) => {
    setFile(selectedFile);
    setStatus('ready');
    setError(null);
    setTranscript([]);
    setProgress(0);
  };
  
  const resetState = () => {
    setFile(null);
    setStatus('idle');
    setProgress(0);
    setProgressMessage('');
    setTranscript([]);
    setError(null);
  };

  const handleTranscribe = useCallback(async () => {
    if (!file) return;

    setStatus('processing');
    setError(null);
    setTranscript([]);

    try {
      setProgressMessage('Processing audio file...');
      setProgress(5);

      const audioChunks = await chunkAudioAndConvertToBase64(file, 60); // 60-second chunks
      
      setProgressMessage(`Audio chunked. Found ${audioChunks.length} chunks.`);
      setProgress(20);

      let completedChunks = 0;
      const chunksQueue = [...audioChunks];
      const CONCURRENCY_LIMIT = 4;

      const worker = async () => {
        while (chunksQueue.length > 0) {
          const chunk = chunksQueue.shift();
          if (!chunk) continue;
          
          const resultText = await transcribeAudio(chunk.base64, chunk.startTime);
          
          const newSegments: TranscriptSegment[] = [];
          const lines = resultText.split('\n').filter(line => line.trim() !== '');
          lines.forEach(line => {
              const match = line.match(/\[(.*?)\] (Speaker [A-Z0-9]+): (.*)/);
              if (match) {
                  const [_, timestamp, speaker, text] = match;
                  newSegments.push({ timestamp, speaker, text });
              }
          });

          // Update state using a function to get the latest state and prevent race conditions
          setTranscript(currentTranscript => 
              [...currentTranscript, ...newSegments].sort((a, b) => a.timestamp.localeCompare(b.timestamp))
          );
          
          completedChunks++;
          const progressPercentage = 20 + (completedChunks / audioChunks.length) * 75;
          setProgress(progressPercentage);
          setProgressMessage(`Transcribing... ${completedChunks}/${audioChunks.length} chunks complete.`);
        }
      };

      const workers = Array(CONCURRENCY_LIMIT).fill(null).map(worker);
      await Promise.all(workers);
      
      setProgressMessage('Transcription complete!');
      setProgress(100);
      setStatus('complete');
    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during transcription.';
      setError(`Transcription failed: ${errorMessage}. Please check the console for details and ensure your API key is configured correctly.`);
      setStatus('error');
    }
  }, [file]);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 sm:p-8 font-sans">
      <div className="w-full max-w-4xl">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-600">
            Audio Transcriber Pro
          </h1>
          <p className="text-gray-400 mt-2">
            Upload large audio files and get speaker-separated transcripts powered by Gemini.
          </p>
        </header>

        <main className="bg-gray-800/50 rounded-2xl shadow-2xl p-6 sm:p-8 ring-1 ring-white/10">
          {status === 'idle' || status === 'ready' ? (
            <FileUpload onFileChange={handleFileChange} file={file} />
          ) : (
            <TranscriptionView
              status={status}
              progress={progress}
              progressMessage={progressMessage}
              transcript={transcript}
              error={error}
              fileName={file?.name}
              onReset={resetState}
            />
          )}

          {status === 'ready' && (
            <div className="mt-8 text-center">
              <button
                onClick={handleTranscribe}
                className="px-8 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-opacity-75 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={!file}
              >
                Transcribe Audio
              </button>
              <p className="text-xs text-gray-500 mt-4">Note: Processing large files can be slow and may consume API resources.</p>
            </div>
          )}
        </main>
        
        <footer className="text-center mt-8 text-gray-500 text-sm">
          <p>&copy; {new Date().getFullYear()} Audio Transcriber Pro. Built with React & Gemini.</p>
        </footer>
      </div>
    </div>
  );
};

export default App;
