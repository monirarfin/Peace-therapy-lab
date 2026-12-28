import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../../data/defaultContent';
import {
  buildYouTubeEmbedUrl,
  sendYouTubeCommand,
  subscribeYouTubeEvents,
  YOUTUBE_EMBED_ORIGIN,
} from '../../lib/heroMedia';
import type { HeroDeviceKey, HeroMediaConfig, Language } from '../../types';

function useActiveDevice(forcedDevice?: HeroDeviceKey): HeroDeviceKey {
  const [device, setDevice] = useState<HeroDeviceKey>(() => {
    if (forcedDevice) return forcedDevice;
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 640) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'desktop';
  });

  useEffect(() => {
    if (forcedDevice) {
      setDevice(forcedDevice);
      return;
    }
    const update = () => {
      if (window.innerWidth < 640) setDevice('mobile');
      else if (window.innerWidth < 1024) setDevice('tablet');
      else setDevice('desktop');
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [forcedDevice]);

  return forcedDevice || device;
}

export function HeroMediaStage({
  config,
  resolveImage,
  lang,
  reducedMotion = false,
  parallax = { x: 0, y: 0 },
  forcedDevice,
  isPreview = false,
}: {
  config: HeroMediaConfig;
  resolveImage: (source?: string) => string;
  lang: Language;
  reducedMotion?: boolean;
  parallax?: { x: number; y: number };
  forcedDevice?: HeroDeviceKey;
  isPreview?: boolean;
}) {
  const activeDevice = useActiveDevice(forcedDevice);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(() => !reducedMotion && config.youtubeAutoplay);
  const [videoVisible, setVideoVisible] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isVideoMode = config.mode === 'youtube' && Boolean(config.youtubeVideoId);

  const resolvedDesktop = resolveImage(config.desktop.imageSource);
  const resolvedTablet = resolveImage(config.tablet.imageSource);
  const resolvedMobile = resolveImage(config.mobile.imageSource);

  const activeSlot = config[activeDevice];
  const fallbackPoster =
    resolvedDesktop || resolvedTablet || resolvedMobile || ASSETS.heroSanctuary;
  const activeImageSrc =
    (activeDevice === 'mobile'
      ? resolvedMobile || resolvedTablet || resolvedDesktop
      : activeDevice === 'tablet'
        ? resolvedTablet || resolvedDesktop || resolvedMobile
        : resolvedDesktop || resolvedTablet || resolvedMobile) || ASSETS.heroSanctuary;

  useEffect(() => {
    setImgError(false);
  }, [activeImageSrc]);

  useEffect(() => {
    if (!isVideoMode) {
      setVideoVisible(false);
      return;
    }
    const shouldAuto = !reducedMotion && config.youtubeAutoplay;
    setIsPlaying(shouldAuto);
    setIsMuted(true);
    setVideoVisible(false);
  }, [isVideoMode, config.youtubeVideoId, config.youtubeAutoplay, reducedMotion]);

  // Listen strictly to youtube-nocookie.com player messages to fade video smoothly in
  useEffect(() => {
    if (!isVideoMode) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE_EMBED_ORIGIN) return;
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data) as {
          event?: string;
          info?: { playerState?: number } | number;
        };
        if (parsed.event === 'onReady') {
          if (!reducedMotion && config.youtubeAutoplay) {
            sendYouTubeCommand(iframeRef.current, 'mute');
            sendYouTubeCommand(iframeRef.current, 'playVideo');
            setVideoVisible(true);
          }
        } else if (parsed.event === 'onStateChange') {
          const st = typeof parsed.info === 'number' ? parsed.info : parsed.info?.playerState;
          if (st === 1) {
            setIsPlaying(true);
            setVideoVisible(true);
          } else if (st === 2) {
            setIsPlaying(false);
          }
        } else if (parsed.event === 'infoDelivery' && typeof parsed.info === 'object' && parsed.info) {
          if (parsed.info.playerState === 1) {
            setIsPlaying(true);
            setVideoVisible(true);
          }
        }
      } catch {
        // Ignore unrelated postMessages
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isVideoMode, config.youtubeAutoplay, reducedMotion]);

  const embedUrl = useMemo(() => {
    if (!isVideoMode) return '';
    return buildYouTubeEmbedUrl(config.youtubeVideoId, {
      autoplay: !reducedMotion && config.youtubeAutoplay,
      loop: config.youtubeLoop,
    });
  }, [isVideoMode, config.youtubeVideoId, config.youtubeAutoplay, config.youtubeLoop, reducedMotion]);

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    sendYouTubeCommand(iframeRef.current, nextMuted ? 'mute' : 'unMute');
    if (!nextMuted && !isPlaying) {
      sendYouTubeCommand(iframeRef.current, 'playVideo');
      setIsPlaying(true);
      setVideoVisible(true);
    }
  };

  const handleTogglePlay = () => {
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);
    if (nextPlaying) {
      sendYouTubeCommand(iframeRef.current, 'playVideo');
      setVideoVisible(true);
    } else {
      sendYouTubeCommand(iframeRef.current, 'pauseVideo');
    }
  };

  const handleIframeLoad = () => {
    subscribeYouTubeEvents(iframeRef.current);
    if (!reducedMotion && config.youtubeAutoplay) {
      window.setTimeout(() => {
        setVideoVisible(true);
      }, 900);
    }
  };

  const fitClass = activeSlot.objectFit === 'contain' ? 'object-contain' : 'object-cover';
  const posClass =
    activeSlot.objectPosition === 'top'
      ? 'object-top'
      : activeSlot.objectPosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';

  const frameStyle = forcedDevice
    ? ({ height: `${config[forcedDevice].heightPx}px` } as React.CSSProperties)
    : ({
        '--hero-h-mobile': `${config.mobile.heightPx}px`,
        '--hero-h-tablet': `${config.tablet.heightPx}px`,
        '--hero-h-desktop': `${config.desktop.heightPx}px`,
      } as React.CSSProperties);

  const captionTitle = lang === 'bn' ? config.captionTitleBn : config.captionTitleEn;
  const captionSubtitle = lang === 'bn' ? config.captionSubtitleBn : config.captionSubtitleEn;

  return (
    <div
      className={`${forcedDevice ? '' : 'hero-media-frame'} relative w-full rounded-[28px] bg-white border border-[#D7E6F4] p-2 shadow-[0_24px_60px_-28px_rgba(18,54,106,0.26)] transition-transform duration-300 ease-out`}
      style={{
        ...frameStyle,
        ...(reducedMotion || isPreview
          ? {}
          : {
              transform: `translate3d(${parallax.x * -0.35}px, ${parallax.y * -0.35}px, 0)`,
            }),
      }}
    >
      <div className="relative w-full h-full rounded-[20px] overflow-hidden bg-gradient-to-br from-[#F4F8FC] to-[#E6F0FA]">
        {/* Poster / Responsive Device Image */}
        {!imgError ? (
          <img
            src={isVideoMode ? activeImageSrc || fallbackPoster : activeImageSrc}
            alt={captionTitle || 'Peace Therapy Lab'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`absolute inset-0 w-full h-full ${fitClass} ${posClass} transition-opacity duration-500 ${
              isVideoMode && videoVisible ? 'opacity-0' : 'opacity-100'
            }`}
            loading="eager"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#E6F1FC] to-[#F4F9FD] text-[#12366A] p-6 text-center">
            <Heart className="w-8 h-8 text-[#0EA5E9] mb-2" />
            <p className="text-sm font-medium">Peace Therapy Lab</p>
          </div>
        )}

        {/* Privacy-enhanced silent-autoplay YouTube iframe with safe corner framing */}
        {isVideoMode && embedUrl && (
          <div
            className={`absolute inset-0 overflow-hidden pointer-events-none transition-opacity duration-700 ease-out ${
              videoVisible ? 'opacity-100' : 'opacity-0'
            }`}
            aria-hidden={!videoVisible}
          >
            <iframe
              ref={iframeRef}
              src={embedUrl}
              title={captionTitle || 'Peace Therapy Lab Video'}
              onLoad={handleIframeLoad}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen={false}
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute top-1/2 left-1/2 w-[178%] min-w-full h-[178%] min-h-full max-w-none border-0 pointer-events-none"
              style={{
                transform: `translate(-50%, -50%) scale(${config.youtubeOverscan})`,
              }}
            />
          </div>
        )}

        {/* Measured scrim & optional caption overlay */}
        {config.showCaptionOverlay && (captionTitle || captionSubtitle) && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-44 bg-gradient-to-t from-[#0D274D]/88 via-[#0D274D]/38 to-transparent"
            />
            <div
              className={`absolute inset-x-4 sm:inset-x-5 bottom-4 z-30 transition-transform duration-300 ease-out ${
                isVideoMode ? 'pr-24 sm:pr-28' : ''
              }`}
              style={
                reducedMotion || isPreview
                  ? undefined
                  : {
                      transform: `translate3d(${parallax.x * 0.3}px, ${parallax.y * 0.2}px, 0)`,
                    }
              }
            >
              {captionTitle && (
                <h2 className="text-base sm:text-xl font-bold text-white leading-snug">
                  {captionTitle}
                </h2>
              )}
              {captionSubtitle && (
                <p className="text-xs sm:text-sm text-white/88 mt-0.5 leading-relaxed max-w-md line-clamp-2">
                  {captionSubtitle}
                </p>
              )}
            </div>
          </>
        )}

        {/* Clean custom Video Sound + Play/Pause controls (only in YouTube mode) */}
        {isVideoMode && (
          <div className="absolute right-3 bottom-3 z-40 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={
                isMuted
                  ? lang === 'bn'
                    ? 'শব্দ চালু করুন'
                    : 'Unmute video'
                  : lang === 'bn'
                    ? 'শব্দ বন্ধ করুন'
                    : 'Mute video'
              }
              title={
                isMuted
                  ? lang === 'bn'
                    ? 'শব্দ চালু করুন'
                    : 'Unmute'
                  : lang === 'bn'
                    ? 'শব্দ বন্ধ করুন'
                    : 'Mute'
              }
              className="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-full bg-[#0D274D]/75 hover:bg-[#0D274D]/92 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={
                isPlaying
                  ? lang === 'bn'
                    ? 'ভিডিও থামান'
                    : 'Pause video'
                  : lang === 'bn'
                    ? 'ভিডিও চালান'
                    : 'Play video'
              }
              title={
                isPlaying
                  ? lang === 'bn'
                    ? 'বিরতি দিন'
                    : 'Pause'
                  : lang === 'bn'
                    ? 'চালান'
                    : 'Play'
              }
              className="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-full bg-[#0D274D]/75 hover:bg-[#0D274D]/92 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
