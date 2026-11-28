import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { reducedMotion } from "../../lib/motion";
import { openCardReader } from "../../lib/speech";
import "./guidance.css";

export interface VoiceChapter {
  id: string;
  title: string;
  isCriticalSafety?: boolean;
  lines: string[];
}

interface VoiceProps {
  medicineName: string;
  chapters: VoiceChapter[];
  onClose?: () => void;
}

export function Voice({ medicineName, chapters, onClose }: VoiceProps) {
  const [chapterIndex, setChapterIndex] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const playingRef = useRef(false);

  const currentChapter = chapters[chapterIndex] ?? {
    id: "empty",
    title: "Οδηγίες",
    lines: [],
  };

  const stopAudio = (resetState = true) => {
    playingRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (resetState) setIsPlaying(false);
  };

  const playLine = (chIdx: number, lnIdx: number) => {
    const ch = chapters[chIdx];
    if (!ch || lnIdx >= ch.lines.length) {
      if (chIdx + 1 < chapters.length) {
        setChapterIndex(chIdx + 1);
        setLineIndex(0);
        if (playingRef.current) playLine(chIdx + 1, 0);
      } else {
        stopAudio(true);
      }
      return;
    }

    setLineIndex(lnIdx);
    const text = ch.lines[lnIdx];
    const durationMs = Math.max(2200, text.length * 65) + 350;

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "el-GR";
      utterance.rate = 0.95;
      utterance.onend = () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        if (playingRef.current) playLine(chIdx, lnIdx + 1);
      };
      utterance.onerror = () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        if (playingRef.current) playLine(chIdx, lnIdx + 1);
      };
      window.speechSynthesis.speak(utterance);
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (playingRef.current) playLine(chIdx, lnIdx + 1);
    }, durationMs);
  };

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
  }, [chapterIndex, lineIndex]);

  useEffect(() => {
    const closeReader = openCardReader();
    return () => {
      stopAudio(false);
      closeReader();
    };
  }, []);

  const togglePlay = () => {
    if (isPlaying) {
      stopAudio(true);
    } else {
      playingRef.current = true;
      setIsPlaying(true);
      playLine(chapterIndex, lineIndex);
    }
  };

  const selectChapter = (nextIdx: number) => {
    stopAudio(true);
    setChapterIndex(nextIdx);
    setLineIndex(0);
  };

  return (
    <section className="spotify-voice-mode" aria-label="Φωνητική ανάγνωση">
      <header className="spotify-voice-header">
        <div>
          <span className="spotify-voice-badge">ICF Voice Read Aloud</span>
          <h2 className="spotify-voice-title">{medicineName}</h2>
          <p className="spotify-voice-subtitle">
            Ενότητα {chapterIndex + 1} από {chapters.length}: {currentChapter.title}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              stopAudio(true);
              onClose();
            }}
          >
            Κλείσιμο
          </button>
        )}
      </header>

      <div
        className={`spotify-lyrics-stage ${
          currentChapter.isCriticalSafety ? "is-safety-zone" : ""
        }`}
        aria-live="polite"
      >
        {currentChapter.lines.map((line, idx) => {
          const isActive = idx === lineIndex;
          return (
            <button
              key={idx}
              ref={isActive ? activeLineRef : null}
              type="button"
              onClick={() => {
                setLineIndex(idx);
                if (isPlaying) playLine(chapterIndex, idx);
              }}
              className={`spotify-lyric-line ${isActive ? "is-active" : ""} ${
                isActive && currentChapter.isCriticalSafety ? "is-alert" : ""
              }`}
            >
              {line}
            </button>
          );
        })}
      </div>

      <div className="spotify-chapter-pills">
        {chapters.map((ch, idx) => (
          <button
            key={ch.id}
            type="button"
            className={`spotify-pill ${idx === chapterIndex ? "is-selected" : ""} ${
              ch.isCriticalSafety ? "is-danger" : ""
            }`}
            onClick={() => selectChapter(idx)}
          >
            {idx + 1}. {ch.title}
          </button>
        ))}
      </div>

      <div className="spotify-controls">
        <button
          type="button"
          className="spotify-ctrl-btn"
          onClick={() =>
            selectChapter((chapterIndex - 1 + chapters.length) % chapters.length)
          }
          aria-label="Προηγούμενη ενότητα"
        >
          <Icon name="back" size={24} />
        </button>

        <button type="button" className="spotify-play-btn" onClick={togglePlay}>
          {isPlaying ? "Παύση" : "Ακρόαση"}
        </button>

        <button
          type="button"
          className="spotify-ctrl-btn"
          onClick={() => selectChapter((chapterIndex + 1) % chapters.length)}
          aria-label="Επόμενη ενότητα"
        >
          <Icon name="chevron" size={24} />
        </button>
      </div>
    </section>
  );
}
