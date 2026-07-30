import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import wavDecoder from 'wav-decoder';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import MusicTempo from 'music-tempo';

// music-tempo's default params (bufferSize: 2048, hopSize: 441) are tuned
// for 44.1kHz audio — its timing math is expressed in samples, not Hz, so
// decoding at anything else silently throws off the BPM estimate.
const TARGET_SAMPLE_RATE = 44100;
const ANALYSIS_WINDOW_SECONDS = 60; // analyze up to the first 60s — plenty for stable features, keeps this fast

ffmpeg.setFfmpegPath(ffmpegPath);

/**
 * Decodes any uploaded audio format to mono 22.05kHz PCM via ffmpeg, then
 * runs real DSP on the raw samples. There is no free equivalent of
 * Spotify's old proprietary audio-features model, so this is a transparent,
 * from-scratch signal-processing pipeline instead of one black-box call:
 *   - tempo (BPM)      via onset-detection + autocorrelation (music-tempo)
 *   - energy           via RMS amplitude
 *   - brightness       via spectral centroid (a simple from-scratch FFT)
 *   - percussiveness   via zero-crossing rate
 * These four map onto genre/mood tags, which then drive the same Last.fm
 * tag-based recommendation path used for search.
 */
export async function analyzeAudioFile(inputPath) {
  const tmpWav = path.join(os.tmpdir(), `signal-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);

  await new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .audioChannels(1)
      .audioFrequency(TARGET_SAMPLE_RATE)
      .duration(ANALYSIS_WINDOW_SECONDS)
      .format('wav')
      .on('error', reject)
      .on('end', resolve)
      .save(tmpWav);
  });

  try {
    const buffer = await fs.readFile(tmpWav);
    const decoded = await wavDecoder.decode(buffer);
    const samples = decoded.channelData[0]; // Float32Array, -1..1
    const sampleRate = decoded.sampleRate;

    const tempo = estimateTempo(samples);
    const energy = rmsEnergy(samples); // 0..1 roughly
    const centroid = averageSpectralCentroid(samples, sampleRate); // 0..1 normalized to Nyquist
    const zcr = zeroCrossingRate(samples); // 0..1

    const features = {
      bpm: Math.round(tempo),
      energy: round2(energy),
      brightness: round2(centroid),
      percussiveness: round2(zcr),
    };

    return { features, tags: featuresToTags(features) };
  } finally {
    await fs.rm(tmpWav, { force: true });
  }
}

/**
 * Downsamples the raw PCM into a fixed number of peak-amplitude buckets so
 * the frontend can draw an actual waveform of the uploaded file, instead of
 * a generic decorative animation. Normalized 0..1 against the file's own
 * loudest bucket, since absolute amplitude varies wildly by mastering.
 */
function computePeaks(samples, bucketCount = 120) {
  const bucketSize = Math.max(1, Math.floor(samples.length / bucketCount));
  const raw = [];
 
  for (let i = 0; i < bucketCount; i++) {
    const start = i * bucketSize;
    const end = Math.min(start + bucketSize, samples.length);
    if (start >= samples.length) {
      raw.push(0);
      continue;
    }
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(samples[j]);
      if (abs > peak) peak = abs;
    }
    raw.push(peak);
  }
 
  const max = Math.max(...raw, 0.0001);
  return raw.map((v) => round2(v / max));
}



function estimateTempo(samples) {
  try {
    // No sampleRate option exists on this library — it assumes 44.1kHz
    // implicitly via its default bufferSize/hopSize (in samples). We decode
    // to 44.1kHz above specifically so that assumption holds.
    const mt = new MusicTempo(samples);
    if (mt?.tempo && mt.tempo > 40 && mt.tempo < 220) return mt.tempo;
  } catch {
    // fall through to a safe default below
  }
  return 110; // neutral mid-tempo fallback if detection is inconclusive
}

function rmsEnergy(samples) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  // Typical mastered music sits well under 0.3 RMS on a -1..1 scale; scale up and clamp.
  return clamp(rms / 0.28, 0, 1);
}

function zeroCrossingRate(samples) {
  let crossings = 0;
  for (let i = 1; i < samples.length; i++) {
    if ((samples[i] >= 0) !== (samples[i - 1] >= 0)) crossings++;
  }
  const rate = crossings / samples.length;
  // Typical music ZCR is roughly 0.02–0.15; scale into 0..1.
  return clamp(rate / 0.15, 0, 1);
}

function averageSpectralCentroid(samples, sampleRate) {
  const frameSize = 2048;
  const hop = 1024;
  let centroidSum = 0;
  let frames = 0;

  for (let start = 0; start + frameSize <= samples.length; start += hop) {
    const frame = samples.subarray(start, start + frameSize);
    const { re, im } = fft(applyHannWindow(frame));
    const nyquistBins = frameSize / 2;

    let weightedFreqSum = 0;
    let magSum = 0;
    for (let bin = 1; bin < nyquistBins; bin++) {
      const mag = Math.hypot(re[bin], im[bin]);
      const freq = (bin * sampleRate) / frameSize;
      weightedFreqSum += freq * mag;
      magSum += mag;
    }
    if (magSum > 0) {
      centroidSum += weightedFreqSum / magSum;
      frames++;
    }
  }

  if (frames === 0) return 0.4;
  const avgCentroidHz = centroidSum / frames;
  const nyquist = sampleRate / 2;
  return clamp(avgCentroidHz / nyquist, 0, 1);
}

function applyHannWindow(frame) {
  const n = frame.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    out[i] = frame[i] * w;
  }
  return out;
}

/** Minimal iterative radix-2 Cooley-Tukey FFT (power-of-two length only). */
function fft(input) {
  const n = input.length;
  const re = Float64Array.from(input);
  const im = new Float64Array(n);

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
        const vIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + len / 2] = uRe - vRe;
        im[i + k + len / 2] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        const nextIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
        curIm = nextIm;
      }
    }
  }
  return { re, im };
}

/**
 * Rule-based mapping from raw DSP features to Last.fm-style tags.
 * This is explicitly a heuristic, not a trained classifier — documented
 * in the README as the honest limitation of a zero-infra, free-tier build.
 */
function featuresToTags({ bpm, energy, brightness, percussiveness }) {
  const tags = new Set();

  if (bpm >= 150) tags.add('drum and bass');
  else if (bpm >= 122) tags.add('dance');
  else if (bpm >= 95) tags.add('pop');
  else if (bpm >= 75) tags.add('indie');
  else tags.add('chill');

  if (energy > 0.65 && percussiveness > 0.55) tags.add('electronic');
  if (energy > 0.7 && brightness > 0.5) tags.add('energetic');
  if (energy < 0.35) tags.add('mellow');
  if (brightness < 0.3 && energy < 0.5) tags.add('ambient');
  if (brightness > 0.55 && bpm < 110) tags.add('acoustic');
  if (percussiveness > 0.6 && bpm >= 100 && bpm < 140) tags.add('rock');

  return [...tags].slice(0, 4);
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round2 = (n) => Math.round(n * 100) / 100;
