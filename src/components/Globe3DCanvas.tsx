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
  { id: 'cairo', nameAr: 'القاهرة · العقدة الرئيسية', nameEn: 'Cairo · Core Node', coords: [30.0444, 31.2357], phi: 4.18, theta: 0.38, metric: '18ms' },
  { id: 'riyadh', nameAr: 'الرياض · الخليج', nameEn: 'Riyadh · GCC Edge', coords: [24.7136, 46.6753], phi: 3.9, theta: 0.32, metric: '24ms' },
  { id: 'dubai', nameAr: 'دبي · المعارض', nameEn: 'Dubai · Expo Hub', coords: [25.2048, 55.2708], phi: 3.74, theta: 0.34, metric: '29ms' },
  { id: 'london', nameAr: 'لندن · أوروبا', nameEn: 'London · EU West', coords: [51.5072, -0.1276], phi: 4.72, theta: 0.62, metric: '38ms' },
  { id: 'sf', nameAr: 'سان فرانسيسكو · أمريكا', nameEn: 'San Francisco · US', coords: [37.7749, -122.4194], phi: 0.56, theta: 0.44, metric: '61ms' },
];

export function Globe3DCanvas({ accentColor = '#4F46E5' }: { accentColor?: string }) {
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
      size: idx === 0 ? 0.08 : 0.055,
      color: idx === 0 ? [0.39, 0.40, 0.95] : [0.02, 0.71, 0.83],
    }));

    const arcs: Arc[] = HUBS.slice(1).map((hub) => ({
      from: HUBS[0].coords,
      to: hub.coords,
      color: [0.39, 0.40, 0.95],
    }));

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width: width * 2,
        height: width * 2,
        phi: currentPhi,
        theta: currentTheta,
        dark: 1,
        diffuse: 1.35,
        mapSamples: 14000,
        mapBrightness: 6.5,
        mapBaseBrightness: 0.06,
        baseColor: [0.07, 0.08, 0.13],
        markerColor: [0.39, 0.40, 0.95],
        glowColor: [0.12, 0.15, 0.30],
        arcColor: [0.02, 0.71, 0.83],
        arcWidth: 1.25,
        arcHeight: 0.25,
        opacity: 0.95,
        markers,
        arcs,
      });

      const tick = () => {
        if (!globe) return;
        const autoSpin = pointerDownX.current === null ? 0.002 : 0;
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
          <Globe2 className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="text-xs font-bold text-white tracking-tight truncate">
            {t('شبكة البوابات متعددة المناطق', 'Global Edge Telemetry Mesh')}
          </span>
        </div>
        <span
          className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-400/20 tabular-nums shrink-0"
          dir="ltr"
        >
          {currentNode.metric} · Edge
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[270px] aspect-square flex items-center justify-center">
        {webglFailed ? (
          <div className="w-full h-full rounded-full border border-white/10 bg-[#0D1017] flex flex-col items-center justify-center gap-2 p-6 text-center">
            <Globe2 className="w-10 h-10 text-indigo-400" />
            <p className="text-xs font-semibold text-zinc-300">
              {t('القاهرة ⇄ الرياض ⇄ دبي ⇄ لندن', 'Cairo ⇄ Riyadh ⇄ Dubai ⇄ London')}
            </p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={t('كرة أرضية ثلاثية الأبعاد لمناطق تشغيل GateOS', 'Interactive 3D deployment telemetry globe')}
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
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition border ${
                isActive
                  ? 'text-white border-transparent'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20'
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
