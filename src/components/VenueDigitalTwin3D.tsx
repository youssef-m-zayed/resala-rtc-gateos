'use client';

import React, { Component, useRef, useState } from 'react';
import Link from 'next/link';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Float, Html } from '@react-three/drei';
import * as THREE from 'three';
import { ArrowUpRight, Box, Layers, RotateCcw } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

type ZoneId = 'ops' | 'stage' | 'gates' | 'expo';

interface ZoneMeta {
  id: ZoneId;
  titleAr: string;
  titleEn: string;
  roleAr: string;
  roleEn: string;
  metricAr: string;
  metricEn: string;
  route: string;
  routeLabelAr: string;
  routeLabelEn: string;
}

const ZONES: Record<ZoneId, ZoneMeta> = {
  ops: {
    id: 'ops',
    titleAr: 'طابق غرفة العمليات والتحكم',
    titleEn: 'Command & Operations Loft',
    roleAr: 'مدير الفعالية، اللجان، والميزانية',
    roleEn: 'Event Directors, Committees & Finance',
    metricAr: 'متابعة 40 متطوع + ميزانية الموردين + سجل الأزمات',
    metricEn: '40 Staff Shifts · Live Budget Variance · Incident SLA',
    route: '/admin',
    routeLabelAr: 'افتح غرفة العمليات',
    routeLabelEn: 'Open Command Room',
  },
  stage: {
    id: 'stage',
    titleAr: 'المسرح الرئيسي وشاشة العرض',
    titleEn: 'Keynote Stage & Projection Wall',
    roleAr: 'فريق الـ PR، المتحدثون، ومنسق الكواليس',
    roleEn: 'PR Leads, Speakers & Backstage Producers',
    metricAr: 'رفع سلايدز ذاتي + بث الأسئلة الحية للبروجكتور',
    metricEn: 'Self-Service Slides · Live Q&A Beam · Run-of-Show',
    route: '/projector',
    routeLabelAr: 'افتح شاشة المسرح',
    routeLabelEn: 'Open Live Stage',
  },
  gates: {
    id: 'gates',
    titleAr: 'بوابات الدخول والورش IN/OUT',
    titleEn: 'Offline Check-In Gates & Workshops',
    roleAr: 'طاقم البوابات والأمن والاعتماد',
    roleEn: 'Door Crew, Walk-In Desk & Workshop Trackers',
    metricAr: 'مزامنة أوفلاين IndexedDB + منع تكرار 409',
    metricEn: 'Offline IndexedDB Cache · Atomic 409 Anti-Passback',
    route: '/gate',
    routeLabelAr: 'افتح وحدة البوابات',
    routeLabelEn: 'Open Gate Console',
  },
  expo: {
    id: 'expo',
    titleAr: 'أجنحة الرعاة وصالة المعرض',
    titleEn: 'Sponsor Expo Pavilions',
    roleAr: 'شركاء التكنولوجيا والعارضون',
    roleEn: 'Exhibitors, Booth Reps & Sponsors',
    metricAr: 'ماسح عملاء فوري 1–5 نجوم + تصدير CSV',
    metricEn: 'Booth QR Lead Scorer · Opt-In Networking · CSV ROI',
    route: '/exhibitor',
    routeLabelAr: 'افتح تطبيق العارضين',
    routeLabelEn: 'Open Exhibitor App',
  },
};

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function VenueAssembly({
  exploded,
  selectedZone,
  onSelectZone,
}: {
  exploded: boolean;
  selectedZone: ZoneId;
  onSelectZone: (z: ZoneId) => void;
}) {
  const opsRef = useRef<THREE.Group>(null);
  const stageRef = useRef<THREE.Group>(null);
  const gatesRef = useRef<THREE.Group>(null);
  const expoRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const speed = Math.min(1, delta * 5.5);
    if (opsRef.current) {
      opsRef.current.position.y = THREE.MathUtils.lerp(opsRef.current.position.y, exploded ? 2.15 : 1.35, speed);
    }
    if (stageRef.current) {
      stageRef.current.position.z = THREE.MathUtils.lerp(stageRef.current.position.z, exploded ? -2.35 : -1.8, speed);
    }
    if (gatesRef.current) {
      gatesRef.current.position.z = THREE.MathUtils.lerp(gatesRef.current.position.z, exploded ? 2.55 : 2.0, speed);
    }
    if (expoRef.current) {
      expoRef.current.position.x = THREE.MathUtils.lerp(expoRef.current.position.x, exploded ? 2.65 : 2.1, speed);
    }
    if (pulseRef.current) {
      pulseRef.current.position.z = 1.9 - ((state.clock.elapsedTime * 1.1) % 3.2);
    }
  });

  const accentColor = '#0071E3';

  return (
    <group position={[0, -0.3, 0]}>
      {/* Venue Limestone Ground Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[9, 7.5, 0.14]} />
        <meshStandardMaterial color="#F5F5F7" roughness={0.65} metalness={0.05} />
      </mesh>

      {/* Architectural Floor Grid */}
      <gridHelper args={[9, 18, '#D2D2D7', '#E5E5EA']} position={[0, 0.08, 0]} />

      {/* Moving Live Data Packet travelling Gates -> Stage */}
      <mesh ref={pulseRef} position={[-0.6, 0.25, 1.5]}>
        <sphereGeometry args={[0.11, 16, 16]} />
        <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.8} />
      </mesh>

      {/* ZONE 1: Stage & Projection Screen */}
      <group
        ref={stageRef}
        position={[-0.7, 0.15, -1.9]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectZone('stage');
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.35, 1.6]} />
          <meshStandardMaterial color={selectedZone === 'stage' ? accentColor : '#1D1D1F'} roughness={0.4} />
        </mesh>
        {/* Projection LED Wall */}
        <mesh position={[0, 1.15, -0.65]} castShadow>
          <boxGeometry args={[4.1, 1.6, 0.12]} />
          <meshStandardMaterial
            color="#0B0F19"
            emissive={selectedZone === 'stage' ? accentColor : '#147CE5'}
            emissiveIntensity={0.45}
            roughness={0.2}
          />
        </mesh>
        {/* Speaker Podium */}
        <mesh position={[0, 0.55, 0.25]} castShadow>
          <boxGeometry args={[0.35, 0.5, 0.35]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
        <Html position={[0, 2.25, -0.65]} center distanceFactor={10}>
          <button
            type="button"
            onClick={() => onSelectZone('stage')}
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shadow-sm border ${
              selectedZone === 'stage'
                ? 'bg-[#0071E3] text-white border-[#0071E3]'
                : 'bg-white/90 text-[#1D1D1F] border-black/10'
            }`}
          >
            Main Stage & Projector
          </button>
        </Html>
      </group>

      {/* ZONE 2: Physical Turnstile Gates */}
      <group
        ref={gatesRef}
        position={[-0.8, 0.08, 2.1]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectZone('gates');
        }}
      >
        {[-1.5, -0.5, 0.5, 1.5].map((xPos, idx) => (
          <group key={xPos} position={[xPos, 0.4, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.24, 0.78, 0.85]} />
              <meshStandardMaterial color={selectedZone === 'gates' ? '#10B981' : '#3A3A3C'} metalness={0.4} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.44, 0.2]}>
              <boxGeometry args={[0.16, 0.06, 0.16]} />
              <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={idx === 2 ? 1.2 : 0.6} />
            </mesh>
          </group>
        ))}
        <Html position={[0, 1.2, 0]} center distanceFactor={10}>
          <button
            type="button"
            onClick={() => onSelectZone('gates')}
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shadow-sm border ${
              selectedZone === 'gates'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white/90 text-[#1D1D1F] border-black/10'
            }`}
          >
            4× Offline Turnstiles (/gate)
          </button>
        </Html>
      </group>

      {/* ZONE 3: Sponsor & Exhibitor Expo Booths */}
      <group
        ref={expoRef}
        position={[2.2, 0.08, -0.1]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectZone('expo');
        }}
      >
        {[-1.4, 0, 1.4].map((zPos) => (
          <group key={zPos} position={[0, 0.55, zPos]}>
            <mesh castShadow>
              <boxGeometry args={[1.1, 1.05, 0.95]} />
              <meshStandardMaterial color={selectedZone === 'expo' ? accentColor : '#E5E5EA'} roughness={0.4} />
            </mesh>
            <mesh position={[-0.58, 0.15, 0]}>
              <boxGeometry args={[0.08, 0.45, 0.55]} />
              <meshStandardMaterial color="#1D1D1F" />
            </mesh>
          </group>
        ))}
        <Html position={[0, 1.65, 0]} center distanceFactor={10}>
          <button
            type="button"
            onClick={() => onSelectZone('expo')}
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shadow-sm border ${
              selectedZone === 'expo'
                ? 'bg-[#0071E3] text-white border-[#0071E3]'
                : 'bg-white/90 text-[#1D1D1F] border-black/10'
            }`}
          >
            Exhibitor Booths (/exhibitor)
          </button>
        </Html>
      </group>

      {/* ZONE 4: Elevated Command & Ops Mezzanine */}
      <group
        ref={opsRef}
        position={[-2.35, 1.35, -0.1]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectZone('ops');
        }}
      >
        <Float speed={1.5} rotationIntensity={0.04} floatIntensity={0.12}>
          <mesh castShadow>
            <boxGeometry args={[1.7, 0.18, 2.8]} />
            <meshStandardMaterial
              color={selectedZone === 'ops' ? accentColor : '#1D1D1F'}
              transparent
              opacity={0.92}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.35, 0]} castShadow>
            <boxGeometry args={[0.9, 0.45, 1.4]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
          </mesh>
        </Float>
        <Html position={[0, 1.05, 0]} center distanceFactor={10}>
          <button
            type="button"
            onClick={() => onSelectZone('ops')}
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shadow-sm border ${
              selectedZone === 'ops'
                ? 'bg-[#0071E3] text-white border-[#0071E3]'
                : 'bg-white/90 text-[#1D1D1F] border-black/10'
            }`}
          >
            Ops Command Loft (/admin)
          </button>
        </Html>
      </group>
    </group>
  );
}

export function VenueDigitalTwin3D() {
  const { lang, t } = usePreferences();
  const [exploded, setExploded] = useState(false);
  const [selectedZone, setSelectedZone] = useState<ZoneId>('ops');
  const active = ZONES[selectedZone];

  const fallbackUi = (
    <div className="h-[420px] rounded-2xl bg-[#F5F5F7] dark:bg-[#1D1D1F] flex flex-col items-center justify-center p-6 text-center gap-3">
      <Box className="w-10 h-10 text-[#0071E3]" />
      <p className="text-sm font-bold">{t('توأم القاعة التفاعلي ثلاثي الأبعاد', '3D Venue Digital Twin')}</p>
      <p className="text-xs text-[#6E6E73]">
        {t('أربع مناطق تشغيلية مترابطة: غرفة العمليات، المسرح، البوابات، وأجنحة الرعاة.', '4 synchronized venue zones: Ops Loft, Main Stage, Turnstile Gates, Sponsor Expo.')}
      </p>
    </div>
  );

  return (
    <section className="bg-white dark:bg-black py-20 sm:py-24 border-y border-black/[0.06] dark:border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              {t('توأم رقمي ثلاثي الأبعاد لقاعة الحدث كاملة', 'Interactive 3D Venue Twin & Physical Infrastructure')}
            </h2>
            <p className="text-sm sm:text-base text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
              {t(
                'اسحب لتدوير المبنى، فكك الطبقات المعمارية (Exploded View)، واضغط على أي منطقة لاختبار ربطها المباشر بأدوار الفريق.',
                'Orbit the live Three.js venue rig, explode architectural layers, and click any zone to inspect its live operational software.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className={`h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                exploded
                  ? 'bg-[#0071E3] text-white'
                  : 'bg-[#F5F5F7] dark:bg-[#1D1D1F] text-[#1D1D1F] dark:text-white hover:bg-black/[0.08]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {exploded ? t('تجميع القاعة', 'Assemble Venue') : t('تفكيك الطبقات 3D', 'Explode Layers 3D')}
            </button>
            <button
              type="button"
              onClick={() => {
                setExploded(false);
                setSelectedZone('ops');
              }}
              className="h-9 px-3 rounded-full bg-[#F5F5F7] dark:bg-[#1D1D1F] text-[#6E6E73] hover:text-[#1D1D1F] text-xs font-medium inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Three.js R3F Canvas (8 cols) */}
          <div className="lg:col-span-8 min-w-0 rounded-2xl overflow-hidden bg-[#F5F5F7] dark:bg-[#111113] border border-black/[0.06] dark:border-white/[0.08] h-[380px] sm:h-[440px] relative">
            <WebGLErrorBoundary fallback={fallbackUi}>
              <Canvas shadows camera={{ position: [6.8, 5.6, 8.2], fov: 42 }}>
                <color attach="background" args={['#F5F5F7']} />
                <ambientLight intensity={0.85} />
                <directionalLight position={[6, 10, 6]} intensity={1.15} castShadow />
                <VenueAssembly
                  exploded={exploded}
                  selectedZone={selectedZone}
                  onSelectZone={setSelectedZone}
                />
                <ContactShadows position={[0, -0.22, 0]} opacity={0.28} scale={12} blur={2.4} />
                <OrbitControls
                  makeDefault
                  enablePan={false}
                  minDistance={4.8}
                  maxDistance={13.5}
                  maxPolarAngle={Math.PI / 2.15}
                  autoRotate={!exploded}
                  autoRotateSpeed={0.6}
                />
              </Canvas>
            </WebGLErrorBoundary>
            <div className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-between text-[11px] text-[#6E6E73]">
              <span className="px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-md border border-black/5">
                {t('اسحب للتدوير 360° · اضغط على أي منطقة', 'Drag to orbit 360° · Click any 3D zone')}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-md font-mono border border-black/5" dir="ltr">
                Three.js WebGL
              </span>
            </div>
          </div>

          {/* Synchronized Architectural Zone Inspector (4 cols) */}
          <div className="lg:col-span-4 min-w-0 rounded-2xl bg-[#F5F5F7] dark:bg-[#1D1D1F] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.values(ZONES) as ZoneMeta[]).map((z) => {
                  const isSel = z.id === selectedZone;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZone(z.id)}
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold text-start transition ${
                        isSel
                          ? 'bg-[#0071E3] text-white shadow-sm'
                          : 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-zinc-200'
                      }`}
                    >
                      {lang === 'ar' ? z.titleAr.split(' ')[0] + ' ' + (z.titleAr.split(' ')[1] || '') : z.titleEn.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#2C2C2E] space-y-2.5">
                <h3 className="font-bold text-base">
                  {lang === 'ar' ? active.titleAr : active.titleEn}
                </h3>
                <div className="text-xs font-semibold text-[#0071E3]">
                  {lang === 'ar' ? active.roleAr : active.roleEn}
                </div>
                <p className="text-xs text-[#6E6E73] dark:text-zinc-300 leading-relaxed">
                  {lang === 'ar' ? active.metricAr : active.metricEn}
                </p>
              </div>
            </div>

            <Link
              href={active.route}
              className="h-10 px-4 rounded-full bg-[#1D1D1F] dark:bg-[#0071E3] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition"
            >
              <span>{lang === 'ar' ? active.routeLabelAr : active.routeLabelEn}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
