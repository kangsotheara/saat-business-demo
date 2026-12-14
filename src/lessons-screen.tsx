import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  X,
  Clapperboard,
  Film,
  RotateCcw,
} from 'lucide-react';
import { useApp } from './context';
import { translate } from './i18n';
import { ProductArt } from './ui';
import { chapters, elapsed, lessonText, type Lesson, type Chapter } from './lessons';
import './lessons.css';

function useWords() {
  const { lang } = useApp();
  return (key: keyof typeof lessonText) => translate(lang, lessonText[key]);
}
export function BusinessVideos() {
  const { go } = useApp(),
    word = useWords();
  return (
    <button className="learn-link" onClick={() => go('store/learn')}>
      <span>
        <small>
          <Clapperboard size={16} /> SAAT
        </small>
        <strong>{word('business')}</strong>
      </span>
      <span className="learn-stack" aria-hidden="true">
        <ProductArt art={5} alt="" />
        <ProductArt art={2} alt="" />
        <i>
          <Play size={16} fill="currentColor" />
        </i>
      </span>
    </button>
  );
}

export function MachineLessons({ target, name }: { target: string; name?: string }) {
  const word = useWords();
  const [open, show] = useState(false);
  const toggle = (
    <button
      type="button"
      className="learn-toggle"
      aria-expanded={open}
      aria-label={name ? word('lessons') + ' · ' + name : undefined}
      onClick={() => show(!open)}
    >
      {!name && (
        <i>
          <Clapperboard size={20} />
        </i>
      )}
      <span>
        {name && <strong>{name}</strong>}
        <span>
          {name && <Play size={12} fill="currentColor" />}
          {word('lessons')}
          {name && <ChevronDown size={14} />}
        </span>
      </span>
      {!name && <ChevronDown size={20} />}
    </button>
  );
  const contents = (
    <>
      {toggle}
      {open && <LessonList target={target} />}
    </>
  );
  return name ? contents : <div className="learn-box card">{contents}</div>;
}

function Thumbnail({ lesson }: { lesson: Lesson }) {
  return (
    <span aria-hidden="true" className="learn-thumb">
      {lesson.poster ? (
        <img src={lesson.poster} alt="" loading="lazy" />
      ) : (
        <ProductArt art={lesson.art ?? 0} alt="" />
      )}
      <i>
        <Play size={11} fill="currentColor" />
      </i>
    </span>
  );
}
export function LessonList({ target = 'business' }: { target?: string }) {
  const { lang, t } = useApp(),
    word = useWords();
  const [groups, set] = useState<Chapter[]>();
  const [attempt, retry] = useState(0);
  const [start, select] = useState<number | null>(null);
  const business = target === 'business';
  useEffect(() => {
    const controller = new AbortController();
    set(undefined);
    fetch('./lessons/catalog.json', { signal: controller.signal, cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw Error('catalog');
        return r.json();
      })
      .then((raw) => {
        if (!controller.signal.aborted) set(chapters(raw, target));
      })
      .catch(() => {
        if (!controller.signal.aborted) set([]);
      });
    return () => controller.abort();
  }, [target, attempt]);
  if (!groups)
    return (
      <div className="learn-msg" role="status">
        {word('loading')}
      </div>
    );
  if (!groups.length)
    return (
      <div className="learn-msg">
        {word('error')}{' '}
        <button className="secondary" onClick={() => retry(attempt + 1)}>
          {t('retry')}
        </button>
      </div>
    );
  const feed = groups.flatMap((g) => g.lessons);
  const first = feed[0];
  return (
    <div className={'learn-list' + (business ? ' learn-hub' : '')}>
      {business && (
        <button className="learn-feature" onClick={() => select(0)}>
          <span>
            <small>
              <Film size={16} /> {word('business')}
            </small>
            <strong>{translate(lang, first.title)}</strong>
            <b>
              <Play size={15} fill="currentColor" />
              {word('watch')}
            </b>
          </span>
          <Thumbnail lesson={first} />
        </button>
      )}
      {groups.map((group, i) => (
        <details key={group.id} open={business || i === 0} className={business ? 'card' : ''}>
          <summary>
            <span>{translate(lang, group.title)}</span>
            <small>{group.lessons.length}</small>
            <ChevronDown size={17} />
          </summary>
          {group.lessons.map((lesson) => (
            <button key={lesson.id} className="learn-row" onClick={() => select(feed.indexOf(lesson))}>
              <Thumbnail lesson={lesson} />
              <strong>{translate(lang, lesson.title)}</strong>
              <small>{elapsed(lesson.seconds)}</small>
            </button>
          ))}
        </details>
      ))}
      {start !== null &&
        createPortal(<Reels feed={feed} start={start} close={() => select(null)} />, document.body)}
    </div>
  );
}

function Reels({ feed, start, close }: { feed: Lesson[]; start: number; close: () => void }) {
  const word = useWords(),
    { lang, t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null),
    track = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(start);
  const [paused, pause] = useState(true),
    [muted, mute] = useState(true),
    [error, fail] = useState(false);
  const [time, clock] = useState(0);
  const current = feed[index];
  const [duration, length] = useState(current.seconds);
  const caption = current.captions?.findLast((c) => c.at <= time);
  function jump(i: number, smooth = true) {
    const node = track.current;
    if (!node || i < 0 || i >= feed.length) return;
    node.scrollTo({
      top: node.clientHeight * i,
      behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
    });
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    jump(start, false);
    const visibility = () => {
      if (document.hidden) video.current?.pause();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      el.close();
    };
  }, []);
  useEffect(() => {
    const onSize = () => jump(index, false);
    window.addEventListener('resize', onSize);
    return () => window.removeEventListener('resize', onSize);
  }, [index]);
  function play() {
    const v = video.current;
    if (v)
      void v.play().catch(() => {
        if (video.current === v && v.paused) pause(true);
      });
  }
  useLayoutEffect(() => {
    const v = video.current!;
    clock(0);
    length(current.seconds);
    fail(false);
    pause(true);
    play();
    return () => {
      v.pause();
    };
  }, [index]);
  function toggle() {
    const v = video.current;
    if (!v) return;
    if (error) {
      fail(false);
      v.load();
    }
    if (v.paused) play();
    else v.pause();
  }
  const title = translate(lang, current.title);
  return (
    <dialog
      ref={dialog}
      className="learn-player"
      aria-label={word('lessons')}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          jump(index + (e.key === 'ArrowDown' ? 1 : -1));
        }
      }}
    >
      <div
        className="learn-track"
        ref={track}
        onScroll={(e) => {
          const node = e.currentTarget;
          const next = Math.max(0, Math.min(feed.length - 1, Math.round(node.scrollTop / node.clientHeight)));
          if (Number.isFinite(next) && next !== index) setIndex(next);
        }}
      >
        {feed.map((lesson, i) => (
          <div className="learn-frame" key={lesson.id} aria-hidden={index !== i}>
            {index === i ? (
              <button
                type="button"
                className="learn-surface"
                aria-label={error ? t('retry') : paused ? word('play') : word('pause')}
                onClick={toggle}
              >
                <video
                  ref={video}
                  src={lesson.src}
                  poster={lesson.poster}
                  playsInline
                  muted={muted}
                  preload="auto"
                  aria-label={title}
                  onPause={() => pause(true)}
                  onPlaying={() => {
                    pause(false);
                    fail(false);
                  }}
                  onError={() => fail(true)}
                  onLoadedMetadata={(e) => {
                    const seconds = e.currentTarget.duration;
                    if (Number.isFinite(seconds) && seconds > 0) length(seconds);
                  }}
                  onTimeUpdate={(e) => clock(e.currentTarget.currentTime)}
                  onEnded={() => {
                    if (i < feed.length - 1) jump(i + 1);
                  }}
                />
                {error ? (
                  <span className="learn-issue">
                    {word('error')}
                    <b>
                      <RotateCcw size={16} />
                      {t('retry')}
                    </b>
                  </span>
                ) : (
                  paused && (
                    <i>
                      <Play size={30} fill="currentColor" />
                    </i>
                  )
                )}
              </button>
            ) : Math.abs(index - i) === 1 ? (
              <Thumbnail lesson={lesson} />
            ) : null}
          </div>
        ))}
      </div>
      <div className="learn-top">
        <button onClick={close} aria-label={word('close')}>
          <X />
        </button>
        <span>
          <strong>{title}</strong>
          <small>
            {index + 1} / {feed.length}
          </small>
        </span>
        {!current.silent && (
          <button aria-label={word('sound')} aria-pressed={!muted} onClick={() => mute(!muted)}>
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
        )}
      </div>
      <div className="learn-bottom">
        {caption && <p>{translate(lang, caption.text)}</p>}
        <div className="learn-controls">
          <button onClick={toggle} aria-label={error ? t('retry') : paused ? word('play') : word('pause')}>
            {error ? (
              <RotateCcw size={19} />
            ) : paused ? (
              <Play size={18} fill="currentColor" />
            ) : (
              <Pause size={18} fill="currentColor" />
            )}
          </button>
          <input
            type="range"
            aria-label={word('seek')}
            min={0}
            max={duration}
            step={0.1}
            value={Math.min(time, duration)}
            onChange={(e) => {
              const v = video.current;
              if (v && v.readyState) {
                v.currentTime = +e.target.value;
                clock(v.currentTime);
              }
            }}
          />
          <small>
            {elapsed(time)} / {elapsed(duration)}
          </small>
        </div>
        <div className="learn-skip">
          <button aria-label={word('previous')} disabled={!index} onClick={() => jump(index - 1)}>
            <ChevronUp />
          </button>
          <span>{index < feed.length - 1 ? word('swipe') : word('lessons')}</span>
          <button aria-label={word('next')} disabled={index === feed.length - 1} onClick={() => jump(index + 1)}>
            <ChevronDown />
          </button>
        </div>
      </div>
    </dialog>
  );
}
