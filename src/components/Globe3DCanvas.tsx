'use client';

import { useEffect, useRef, useState } from 'react';
import createGlobe, { type Arc, type Marker } from 'cobe';
import { Globe2 } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface HubNode {
  id: string;
  nameAr: string;
  nameEn: string;
  coords: [number, number];
  phi: number;
  theta: number;
  metric: string;
}

const HUBS: HubNode[] = [
  { id: 'cairo', nameAr: 'القاهرة · المقر الرئيسي', nameEn: 'Cairo · Core Node', coords: [30.0444, 31.2357], phi: 4.18, theta: 0.38, metric: '18ms' },
  { id: 'riyadh', nameAr: 'الرياض · الخليج', nameEn: 'Riyadh · GCC Hub', coords: [24.7136, 46.6753], phi: 3.9, theta: 0.32, metric: '24ms' },
  { id: 'dubai', nameAr: 'دبي · المعارض', nameEn: 'Dubai · Expo Hub', coords: [25.2048, 55.2708], phi: 3.74, theta: 0.34, metric: '29ms' },
  { id: 'london', nameAr: 'لندن · أوروبا', nameEn: 'London · EU West', coords: [51.5072, -0.1276], phi: 4.72, theta: 0.62, metric: '38ms' },
  { id: 'sf', nameAr: 'سان فرانسيسكو · أمريكا', nameEn: 'San Francisco · US', coords: [37.7749, -122.4194], phi: 0.56, theta: 0.44, metric: '61ms' },
];

export function Globe3DCanvas({ accentColor = '#0071E3' }: { accentColor?: string }) {
  const { lang, t } = usePreferences();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerDownX = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);
  const targetPhiRef = useRef(HUBS[0].phi);
  const targetThetaRef = useRef(HUBS[0].theta);
  const [activeHub, setActiveHub] = useState<string>('cairo');
  const [webglFailed, setWebglFailed] = useState(false);

  const selectHub = (hub: HubNode) => {
    setActiveHub(hub.id);
    targetPhiRef.current = hub.phi;
    targetThetaRef.current = hub.theta;
    dragOffsetRef.current = 0;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let globe: ReturnType<typeof createGlobe> | null = null;
    let rafId = 0;
    let currentPhi = targetPhiRef.current;
    let currentTheta = targetThetaRef.current;
    let width = canvas.offsetWidth || 280;

    const handleResize = () => {
      if (canvasRef.current) {
        width = canvasRef.current.offsetWidth || 280;
      }
    };
    window.addEventListener('resize', handleResize);

    const markers: Marker[] = HUBS.map((hub, idx) => ({
      id: hub.id,
      location: hub.coords,
      size: idx === 0 ? 0.08 : 0.05,
      color: idx === 0 ? [0.0, 0.44, 0.89] : [0.06, 0.72, 0.51],
    }));

    const arcs: Arc[] = HUBS.slice(1).map((hub) => ({
      from: HUBS[0].coords,
      to: hub.coords,
      color: [0.0, 0.44, 0.89],
    }));

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width: width * 2,
        height: width * 2,
        phi: currentPhi,
        theta: currentTheta,
        dark: 0,
        diffuse: 1.2,
        mapSamples: 14000,
        mapBrightness: 4.5,
        mapBaseBrightness: 0.06,
        baseColor: [0.96, 0.96, 0.97],
        markerColor: [0.0, 0.44, 0.89],
        glowColor: [0.90, 0.93, 0.98],
        arcColor: [0.0, 0.44, 0.89],
        arcWidth: 1.25,
        arcHeight: 0.24,
        opacity: 0.96,
        markers,
        arcs,
      });

      const tick = () => {
        if (!globe) return;
        const autoSpin = pointerDownX.current === null ? 0.0018 : 0;
        targetPhiRef.current += autoSpin;
        currentPhi += (targetPhiRef.current + dragOffsetRef.current - currentPhi) * 0.08;
        currentTheta += (targetThetaRef.current - currentTheta) * 0.08;
        globe.update({
          phi: currentPhi,
          theta: currentTheta,
          width: width * 2,
          height: width * 2,
        });
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      setWebglFailed(true);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      globe?.destroy();
    };
  }, []);

  const currentNode = HUBS.find((h) => h.id === activeHub) || HUBS[0];

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe2 className="w-4 h-4 text-[#0071E3] shrink-0" />
          <span className="text-xs font-bold text-[#1D1D1F] dark:text-white tracking-tight leading-snug">
            {t('تشغيل الفعاليات في أي مدينة حول العالم', 'Multi-City Live Venue Network')}
          </span>
        </div>
        <span
          className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#0071E3]/10 text-[#0071E3] tabular-nums shrink-0"
          dir="ltr"
        >
          {currentNode.metric} · Sync
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[270px] aspect-square flex items-center justify-center">
        {webglFailed ? (
          <div className="w-full h-full rounded-full border border-black/10 dark:border-white/10 bg-[#F5F5F7] dark:bg-[#2C2C2E] flex flex-col items-center justify-center gap-2 p-6 text-center">
            <Globe2 className="w-10 h-10 text-[#0071E3]" />
            <p className="text-xs font-semibold text-[#1D1D1F] dark:text-zinc-200">
              {t('القاهرة ⇄ الرياض ⇄ دبي ⇄ لندن', 'Cairo ⇄ Riyadh ⇄ Dubai ⇄ London')}
            </p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={t('كرة أرضية ثلاثية الأبعاد لمواقع تشغيل الفعاليات', 'Interactive 3D venue operations globe')}
            onPointerDown={(e) => {
              pointerDownX.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (pointerDownX.current !== null) {
                const delta = e.clientX - pointerDownX.current;
                dragOffsetRef.current = delta * 0.008;
              }
            }}
            onPointerUp={() => {
              targetPhiRef.current += dragOffsetRef.current;
              dragOffsetRef.current = 0;
              pointerDownX.current = null;
            }}
            onPointerLeave={() => {
              if (pointerDownX.current !== null) {
                targetPhiRef.current += dragOffsetRef.current;
                dragOffsetRef.current = 0;
                pointerDownX.current = null;
              }
            }}
            className="w-full h-full cursor-grab active:cursor-grabbing touch-none select-none"
          />
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {HUBS.map((hub) => {
          const isActive = hub.id === activeHub;
          return (
            <button
              key={hub.id}
              type="button"
              onClick={() => selectHub(hub)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition border ${
                isActive
                  ? 'text-white border-transparent'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.06] border-black/[0.06] dark:border-white/[0.1] text-[#1D1D1F] dark:text-zinc-300 hover:bg-black/[0.06]'
              }`}
              style={isActive ? { background: accentColor } : undefined}
            >
              {lang === 'ar' ? hub.nameAr.split(' · ')[0] : hub.nameEn.split(' · ')[0]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
