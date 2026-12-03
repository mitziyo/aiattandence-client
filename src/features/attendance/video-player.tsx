'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize, Pause, Play, ScanFace, Video, TriangleAlert, RotateCcw } from 'lucide-react';
import type { Session, Overlay } from '@/lib/api/schemas';
import { clock } from '@/lib/i18n/ko';
export function closestOverlay(frames: Overlay[], ms: number) {
  let lo = 0,
    hi = frames.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].tMs < ms) lo = mid + 1;
    else hi = mid - 1;
  }
  const a = frames[lo],
    b = frames[hi];
  const best = !a ? b : !b ? a : Math.abs(a.tMs - ms) < Math.abs(b.tMs - ms) ? a : b;
  return best && Math.abs(best.tMs - ms) <= 250 ? best : null;
}
export function VideoPlayer({
  session,
  onProgress,
  onEnded,
  pauseRequested = false,
}: {
  session: Session;
  onProgress: (ms: number) => void;
  onEnded: () => void;
  pauseRequested?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null),
    stage = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null),
    lastFrame = useRef<Overlay | null>(null);
  const overlays = useRef([...session.overlays].sort((a, b) => a.tMs - b.tMs));
  const initialCursor = useRef(session.snapshot.cursorMs);
  const [position, setPosition] = useState(session.snapshot.cursorMs);
  const [playing, setPlaying] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [mediaError, setMediaError] = useState(false);
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (pauseRequested) video.current?.pause();
  }, [pauseRequested]);
  const resize = useCallback(() => {
    const v = video.current,
      s = stage.current,
      l = layer.current;
    if (!v || !s || !l || !v.videoWidth) return;
    const scale = Math.min(s.clientWidth / v.videoWidth, s.clientHeight / v.videoHeight);
    const w = v.videoWidth * scale,
      h = v.videoHeight * scale;
    Object.assign(l.style, {
      width: `${w}px`,
      height: `${h}px`,
      left: `${(s.clientWidth - w) / 2}px`,
      top: `${(s.clientHeight - h) / 2}px`,
    });
  }, []);
  const paint = useCallback((ms: number) => {
    const frame = closestOverlay(overlays.current, ms);
    if (frame === lastFrame.current) return;
    lastFrame.current = frame;
    const l = layer.current;
    if (!l) return;
    l.replaceChildren();
    for (const box of frame?.boxes ?? []) {
      const el = document.createElement('div');
      el.className = `face-box ${box.state.toLowerCase()}`;
      Object.assign(el.style, {
        left: `${box.x * 100}%`,
        top: `${box.y * 100}%`,
        width: `${box.width * 100}%`,
        height: `${box.height * 100}%`,
      });
      const label = document.createElement('span');
      label.textContent = box.studentCode ?? (box.state === 'REVIEW' ? '검토 필요' : '미등록');
      el.append(label);
      l.append(el);
    }
  }, []);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let handle = 0,
      active = true;
    const callback = (_: number, meta: VideoFrameCallbackMetadata) => {
      if (!active) return;
      paint(meta.mediaTime * 1000);
      handle = v.requestVideoFrameCallback(callback);
    };
    if ('requestVideoFrameCallback' in v) handle = v.requestVideoFrameCallback(callback);
    const observer = new ResizeObserver(resize);
    if (stage.current) observer.observe(stage.current);
    document.addEventListener('fullscreenchange', resize);
    return () => {
      active = false;
      if (handle) v.cancelVideoFrameCallback(handle);
      observer.disconnect();
      document.removeEventListener('fullscreenchange', resize);
    };
  }, [paint, resize]);
  async function toggle() {
    const v = video.current;
    if (!v) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    try {
      await v.play();
      setNotice('');
    } catch {
      setNotice('자동 재생이 차단되었습니다. 재생 버튼을 다시 눌러 주세요.');
    }
  }
  function tick() {
    const v = video.current;
    if (!v) return;
    const ms = Math.min(session.durationMs, Math.floor(v.currentTime * 1000));
    setPosition(ms);
    paint(ms);
    onProgress(ms);
  }
  return (
    <section className="panel video-panel">
      <div className="panel-heading">
        <div>
          <h2>
            <Video size={19} />
            실시간 교실 화면 <span className="sample-badge">데모 영상</span>
          </h2>
          <p>
            컴퓨터 비전 A반 <span className="text-dot">·</span> 합성 교실 시뮬레이션
          </p>
        </div>
        <span className="live-badge">
          <i />
          {session.snapshot.state === 'FINALIZED' ? 'REPLAY' : 'DEMO'}
        </span>
      </div>
      <div ref={stage} className="video-stage" data-testid="video-stage">
        <video
          ref={video}
          src={session.videoUrl}
          poster="/classroom-poster.svg"
          playsInline
          preload="metadata"
          aria-label="데모 영상"
          onLoadedMetadata={() => {
            const v = video.current!;
            v.currentTime = Math.min(
              initialCursor.current / 1000,
              Number.isFinite(v.duration) ? v.duration : session.durationMs / 1000,
            );
            setLoaded(true);
            resize();
            paint(v.currentTime * 1000);
          }}
          onTimeUpdate={tick}
          onSeeked={tick}
          onPlay={() => setPlaying(true)}
          onPause={() => {
            setPlaying(false);
            tick();
          }}
          onEnded={() => {
            tick();
            onEnded();
            setPlaying(false);
          }}
          onError={() => {
            setMediaError(true);
            setPlaying(false);
          }}
        />
        <div className="camera-label">
          <span className="green-dot" />
          CAM 01 <span>가상 교실</span>
        </div>
        <div className="synthetic-label">SYNTHETIC DEMO FOOTAGE</div>
        <div
          ref={layer}
          className="overlay-layer"
          data-testid="overlay-layer"
          aria-hidden="true"
          style={{ visibility: showOverlay ? 'visible' : 'hidden' }}
        />
        {mediaError ? (
          <div className="media-error" role="alert">
            <TriangleAlert size={30} />
            <strong>데모 영상을 불러올 수 없습니다</strong>
            <p>설정된 영상 주소와 네트워크 연결을 확인해 주세요.</p>
            <button
              className="button secondary"
              onClick={() => {
                setMediaError(false);
                setLoaded(false);
                video.current?.load();
              }}
            >
              <RotateCcw size={15} />
              영상 다시 불러오기
            </button>
          </div>
        ) : (
          !playing && (
            <button className="big-play" onClick={toggle} aria-label="데모 영상 재생">
              <Play size={25} fill="currentColor" />
            </button>
          )
        )}
      </div>
      <div className="video-controls">
        <div className="seek-row">
          <input
            aria-label="영상 탐색"
            type="range"
            min={0}
            max={session.durationMs}
            step={100}
            value={Math.min(position, session.durationMs)}
            disabled={!loaded || mediaError}
            onChange={(e) => {
              const ms = Number(e.target.value);
              if (video.current) video.current.currentTime = ms / 1000;
              setPosition(ms);
              paint(ms);
              onProgress(ms);
            }}
          />
          <span>
            {clock(position)} <b>/ {clock(session.durationMs)}</b>
          </span>
        </div>
        <div className="controls-row">
          <div>
            <button
              className="icon-button"
              aria-label={playing ? '일시 정지' : '재생'}
              disabled={mediaError}
              onClick={toggle}
            >
              {playing ? <Pause size={19} /> : <Play size={19} />}
            </button>
            <select
              aria-label="재생 속도"
              defaultValue="1"
              onChange={(e) => {
                if (video.current) video.current.playbackRate = Number(e.target.value);
              }}
            >
              <option value=".5">0.5×</option>
              <option value="1">1× 속도</option>
              <option value="1.5">1.5×</option>
              <option value="2">2×</option>
            </select>
          </div>
          <div>
            <button
              aria-pressed={showOverlay}
              className={`overlay-toggle ${showOverlay ? 'enabled' : ''}`}
              onClick={() => setShowOverlay(!showOverlay)}
            >
              <ScanFace size={16} />
              인식 박스
              <span className="switch" />
            </button>
            <button
              className="icon-button"
              aria-label="전체 화면"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else
                  void stage.current
                    ?.requestFullscreen()
                    .catch(() => setNotice('이 브라우저는 전체 화면을 지원하지 않습니다.'));
              }}
            >
              <Maximize size={18} />
            </button>
          </div>
        </div>
      </div>
      {notice && (
        <p className="player-notice" role="status">
          {notice}
        </p>
      )}
      <div className="video-note">
        <span className="green-dot" />
        사전 정의된 인식 이벤트를 영상 시간과 동기화합니다.
      </div>
    </section>
  );
}
