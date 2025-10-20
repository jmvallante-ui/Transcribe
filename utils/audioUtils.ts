
// This is a browser-only utility.
const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

/**
 * Converts an AudioBuffer to a base64 encoded WAV file string.
 * @param buffer The AudioBuffer to convert.
 * @returns A base64 string representing the WAV file.
 */
function audioBufferToWavBase64(buffer: AudioBuffer): string {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const bufferArray = new ArrayBuffer(length);
  const view = new DataView(bufferArray);
  const channels: Float32Array[] = [];
  let i: number;
  let sample: number;
  let offset = 0;
  let pos = 0;

  // write WAVE header
  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  setUint32(0x20746d66); // "fmt " chunk
  setUint32(16); // length = 16
  setUint16(1); // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
  setUint16(numOfChan * 2); // block-align
  setUint16(16); // 16-bit
  
  setUint32(0x61746164); // "data" - chunk
  setUint32(length - pos - 4); // chunk length

  // write interleaved data
  for (i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < length) {
    for (i = 0; i < numOfChan; i++) {
      // interleave channels
      sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0; // scale to 16-bit signed int
      view.setInt16(pos, sample, true); // write 16-bit sample
      pos += 2;
    }
    offset++; // next source sample
  }

  function setUint16(data: number) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: number) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
  
  // convert to base64
  let binary = '';
  const bytes = new Uint8Array(bufferArray);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}


/**
 * Chunks an audio file, converts each chunk to base64 WAV, and returns them.
 * @param file The audio file to process.
 * @param chunkDurationSeconds The duration of each chunk in seconds.
 * @returns A promise that resolves to an array of audio chunks with start times.
 */
export async function chunkAudioAndConvertToBase64(file: File, chunkDurationSeconds: number): Promise<{ base64: string; startTime: number }[]> {
  const arrayBuffer = await file.arrayBuffer();
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

  const sampleRate = audioBuffer.sampleRate;
  const numberOfChannels = audioBuffer.numberOfChannels;
  const totalSamples = audioBuffer.length;
  const chunkSamples = chunkDurationSeconds * sampleRate;

  const chunks: { base64: string; startTime: number }[] = [];

  for (let offset = 0; offset < totalSamples; offset += chunkSamples) {
    const remainingSamples = totalSamples - offset;
    const currentChunkSamples = Math.min(chunkSamples, remainingSamples);

    if (currentChunkSamples <= 0) continue;

    const chunkBuffer = audioContext.createBuffer(
      numberOfChannels,
      currentChunkSamples,
      sampleRate
    );

    for (let channel = 0; channel < numberOfChannels; channel++) {
      const sourceData = audioBuffer.getChannelData(channel);
      const chunkData = chunkBuffer.getChannelData(channel);
      chunkData.set(sourceData.subarray(offset, offset + currentChunkSamples));
    }
    
    const base64Chunk = audioBufferToWavBase64(chunkBuffer);
    const startTime = offset / sampleRate;

    chunks.push({ base64: base64Chunk, startTime });
  }

  return chunks;
}
