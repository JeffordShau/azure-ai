/**
 * Convert a WebM/Opus Blob from MediaRecorder to PCM WAV Blob (mono, 16kHz)
 * Uses Web Audio API which is widely supported
 * @param {Blob} webmBlob
 * @returns {Promise<Blob>} WAV Blob
 */
export async function convertWebmToWav(webmBlob) {
    const arrayBuffer = await webmBlob.arrayBuffer();
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  
    // Always extract mono (use first channel)
    const channelData = audioBuffer.getChannelData(0);
    const wavBuffer = encodeWAV(channelData, audioBuffer.sampleRate, 16000);
    return new Blob([wavBuffer], { type: "audio/wav" });
  }
  
  /**
   * Encode PCM float32 samples to mono, 16kHz, 16-bit signed little endian WAV
   */
  function encodeWAV(samples, sourceRate, targetRate) {
    // Resample if needed
    const resampled = sourceRate === targetRate ? samples : resample(samples, sourceRate, targetRate);
    const buffer = new ArrayBuffer(44 + resampled.length * 2);
    const view = new DataView(buffer);
  
    // RIFF chunk descriptor
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + resampled.length * 2, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);    // Subchunk1Size
    view.setUint16(20, 1, true);     // AudioFormat (1 = PCM)
    view.setUint16(22, 1, true);     // NumChannels (mono)
    view.setUint32(24, targetRate, true); // SampleRate
    view.setUint32(28, targetRate * 2, true); // ByteRate (SampleRate * NumChannels * BitsPerSample/8)
    view.setUint16(32, 2, true);     // BlockAlign (NumChannels * BitsPerSample/8)
    view.setUint16(34, 16, true);    // BitsPerSample
  
    // data subchunk
    writeString(view, 36, 'data');
    view.setUint32(40, resampled.length * 2, true);
  
    // Write samples
    let offset = 44;
    for (let i = 0; i < resampled.length; i++, offset += 2) {
      // -1...1 converted to 16-bit PCM little endian
      let s = Math.max(-1, Math.min(1, resampled[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return buffer;
  }
  
  function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
  }
  
  function resample(data, sourceRate, targetRate) {
    // Naive linear interpolation: good enough for voice
    const ratio = sourceRate / targetRate;
    const newLength = Math.round(data.length / ratio);
    const result = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const pos = i * ratio;
      const left = Math.floor(pos);
      const right = Math.min(Math.ceil(pos), data.length - 1);
      const weight = pos - left;
      result[i] = (1 - weight) * data[left] + weight * data[right];
    }
    return result;
  }
  