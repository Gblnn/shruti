import { useState } from 'react';
import './App.css';
import { useMicrophonePitch } from './hooks/useMicrophonePitch';
import { SHRUTI_OPTIONS } from './utils/carnaticNotes';

const IN_TUNE_CENTS = 12;

function formatTrailLabel(label: string, octaveOffset: number): string {
  if (octaveOffset < 0) return `${label}̣`;
  if (octaveOffset > 0) return `${label}̇`;
  return label;
}

function App() {
  const [selectedShrutiName, setSelectedShrutiName] = useState('C');
  const selectedShruti =
    SHRUTI_OPTIONS.find((opt) => opt.name === selectedShrutiName) ??
    SHRUTI_OPTIONS[0];

  const {
    isListening,
    error,
    currentNote,
    volume,
    recentNotes,
    start,
    stop,
    clearTrail,
  } = useMicrophonePitch(selectedShruti.frequency);

  const isInTune =
    currentNote !== null && Math.abs(currentNote.cents) <= IN_TUNE_CENTS;

  const clampedCents = currentNote
    ? Math.max(-50, Math.min(50, currentNote.cents))
    : 0;
  const needlePercent = ((clampedCents + 50) / 100) * 100;

  return (
    <main className="app">
      <header className="header">
        <div className="brand">
          <h1 className="brand-title">Shruti</h1>
          <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }} className={`status-pill ${isListening ? 'active' : ''}`}>
            <span className="status-dot" aria-hidden="true" />
            {isListening ? 'Listening' : 'Ready'}
          </span>
        </div>

        <label className="shruti-picker">
          <span className="shruti-label">Sa</span>
          <select
            className="shruti-select"
            value={selectedShrutiName}
            onChange={(e) => setSelectedShrutiName(e.target.value)}
            aria-label="Select base Sa (Shruti)"
          >
            {SHRUTI_OPTIONS.map((opt) => (
              <option key={opt.name} value={opt.name}>
                {opt.name} ({opt.kattai})
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="stage" aria-live="polite">
        <div className="swara-box">
          <span
            className={`sthayi-dot ${currentNote && currentNote.octaveOffset > 0 ? 'visible' : ''
              }`}
            title="Tara Sthayi (Upper Octave)"
            aria-hidden="true"
          />
          <div
            className={`swara-main ${!currentNote ? 'idle' : ''} ${isInTune ? 'in-tune' : ''
              }`}
          >
            {currentNote ? currentNote.swara.label : 'Sa'}
          </div>
          <span
            className={`sthayi-dot ${currentNote && currentNote.octaveOffset < 0 ? 'visible' : ''
              }`}
            title="Mandra Sthayi (Lower Octave)"
            aria-hidden="true"
          />
        </div>

        <div className="swara-meta">
          {currentNote ? (
            <>
              <div className="swara-fullname">
                {currentNote.swara.fullName}
                {currentNote.swara.altLabel
                  ? ` · ${currentNote.swara.altLabel}`
                  : ''}
              </div>
              <div className="swara-sub">
                {currentNote.frequency.toFixed(1)} Hz · {currentNote.westernNote}{' '}
                · {currentNote.sthayiLabel}
              </div>
            </>
          ) : (
            <p className="swara-hint">
              {isListening
                ? 'Sing or play a note into your microphone…'
                : 'Tap Start Listening to detect live Carnatic swaras.'}
            </p>
          )}
        </div>

        <div className="meter-wrap" aria-hidden={!currentNote}>
          <div className="meter-track">
            <div className="meter-center" />
            <div
              className={`meter-needle ${!currentNote ? 'hidden' : ''} ${isInTune ? 'in-tune' : ''
                }`}
              style={{ left: `${needlePercent}%` }}
            />
          </div>
          <div className="meter-labels">
            <span>-50¢</span>
            <span className={`cents-readout ${isInTune ? 'in-tune' : ''}`}>
              {currentNote
                ? `${currentNote.cents > 0 ? '+' : ''}${currentNote.cents}¢`
                : '0¢'}
            </span>
            <span>+50¢</span>
          </div>
        </div>
      </section>

      <section className="trail-section" aria-label="Recent detected notes">
        <div className="trail-header">
          <span className="trail-title">Live Notes</span>
          {recentNotes.length > 0 && (
            <button
              type="button"
              className="trail-clear"
              onClick={clearTrail}
            >
              Clear
            </button>
          )}
        </div>
        <div className="trail-list">
          {recentNotes.length === 0 ? (
            <span className="trail-empty">
              Detected swaras will appear here live
            </span>
          ) : (
            recentNotes.map((item, idx) => (
              <span
                key={item.id}
                className={`trail-chip ${idx === recentNotes.length - 1 ? 'latest' : ''
                  }`}
              >
                {formatTrailLabel(item.label, item.octaveOffset)}
              </span>
            ))
          )}
        </div>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      <footer className="controls">
        <div className="level-bar-track" aria-hidden="true">
          <div
            className="level-bar-fill"
            style={{ width: `${Math.round(volume * 100)}%` }}
          />
        </div>
        <button
          type="button"
          className={`mic-button ${isListening ? 'listening' : ''}`}
          onClick={isListening ? stop : start}
        >
          {isListening ? 'Stop Listening' : 'Start Listening'}
        </button>
      </footer>
    </main>
  );
}

export default App;
