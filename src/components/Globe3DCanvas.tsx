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
  { id: 'dubai', nameAr: 'دبي · المعارض', nameEn: 'Dubai · Expo Node', coords: [25.2048, 55.2708], phi: 3.74, theta: 0.34, metric: '29ms' },
  { id: 'london', nameAr: 'لندن · أوروبا', nameEn: 'London · EU Edge', coords: [51.5072, -0.1276], phi: 4.72, theta: 0.62, metric: '38ms' },
  { id: 'sf', nameAr: 'سان فرانسيسكو · أمريكا', nameEn: 'San Francisco · US West', coords: [37.7749, -122.4194], phi: 0.56, theta: 0.44, metric: '61ms' },
];

export function Globe3DCanvas({ accentColor = '#BE123C' }: { accentColor?: string }) {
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
    let width = canvas.offsetWidth || 320;

    const handleResize = () => {
      if (canvasRef.current) {
        width = canvasRef.current.offsetWidth || 320;
      }
    };
    window.addEventListener('resize', handleResize);

    const markers: Marker[] = HUBS.map((hub, idx) => ({
      id: hub.id,
      location: hub.coords,
      size: idx === 0 ? 0.085 : 0.055,
      color: idx === 0 ? [0.95, 0.28, 0.42] : [0.22, 0.74, 0.97],
    }));

    const arcs: Arc[] = HUBS.slice(1).map((hub) => ({
      from: HUBS[0].coords,
      to: hub.coords,
      color: [0.95, 0.28, 0.42],
    }));

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width: width * 2,
        height: width * 2,
        phi: currentPhi,
        theta: currentTheta,
        dark: 1,
        diffuse: 1.4,
        mapSamples: 14000,
        mapBrightness: 6,
        mapBaseBrightness: 0.08,
        baseColor: [0.09, 0.14, 0.24],
        markerColor: [0.95, 0.28, 0.42],
        glowColor: [0.14, 0.21, 0.36],
        arcColor: [0.95, 0.28, 0.42],
        arcWidth: 1.2,
        arcHeight: 0.26,
        opacity: 0.94,
        markers,
        arcs,
      });

      const tick = () => {
        if (!globe) return;
        const autoSpin = pointerDownX.current === null ? 0.0022 : 0;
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
    <div className="rounded-3xl bg-[#0B1120] text-white border border-white/10 p-4 sm:p-5 overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Globe2 className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="text-xs font-extrabold tracking-tight truncate">
            {t('شبكة بث الحضور والفعاليات العالمية', 'Multi-Region Live Telemetry Mesh')}
          </span>
        </div>
        <span
          className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/20 tabular-nums shrink-0"
          dir="ltr"
        >
          {currentNode.metric} · WebGL
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[300px] aspect-square flex items-center justify-center">
        {webglFailed ? (
          <div className="w-full h-full rounded-full border border-white/15 bg-gradient-to-br from-[#131C31] to-[#070A12] flex flex-col items-center justify-center gap-2 p-6 text-center">
            <Globe2 className="w-12 h-12 text-rose-400" />
            <p className="text-xs font-bold text-slate-300">
              {t('القاهرة ⇄ الرياض ⇄ دبي ⇄ لندن', 'Cairo ⇄ Riyadh ⇄ Dubai ⇄ London')}
            </p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={t('كرة أرضية تفاعلية ثلاثية الأبعاد لمناطق تشغيل GateOS', 'Interactive 3D global deployment telemetry globe')}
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

      <div className="mt-3 flex flex-wrap gap-1.5">
        {HUBS.map((hub) => {
          const isActive = hub.id === activeHub;
          return (
            <button
              key={hub.id}
              type="button"
              onClick={() => selectHub(hub)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                isActive
                  ? 'text-white shadow-sm'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/10 hover:text-white'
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
