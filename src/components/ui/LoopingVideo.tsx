'use client';

import { useEffect, useRef } from 'react';

export function isVideoMedia(src: string): boolean {
    return /\.(mp4|webm)(\?.*)?$/i.test(src);
}

export function getVideoPoster(src: string): string {
    return src.replace(/\.(mp4|webm)(\?.*)?$/i, '_poster.jpg');
}

interface LoopingVideoProps {
    src: string;
    alt: string;
    className?: string;
    controls?: boolean;
}

export default function LoopingVideo({ src, alt, className, controls = false }: LoopingVideoProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        const el = videoRef.current;
        if (!el) return;

        el.defaultMuted = true;
        el.muted = true;
        el.setAttribute('muted', '');
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', 'true');

        const tryPlay = () => {
            if (el.paused) {
                el.play().catch(() => {});
            }
        };

        if (controls) {
            tryPlay();
            return;
        }

        if (typeof IntersectionObserver === 'undefined') {
            tryPlay();
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        tryPlay();
                    } else if (!el.paused) {
                        el.pause();
                    }
                }
            },
            { rootMargin: '160px 0px' }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [src, controls]);

    return (
        <video
            ref={videoRef}
            src={src}
            poster={getVideoPoster(src)}
            autoPlay
            loop
            muted
            playsInline
            controls={controls}
            preload="metadata"
            aria-label={alt}
            className={className}
        />
    );
}
