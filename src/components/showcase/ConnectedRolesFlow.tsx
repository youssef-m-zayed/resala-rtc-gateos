'use client';

import {
  ReactFlow,
  Background,
  MarkerType,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMemo } from 'react';
import { usePreferences } from '@/components/AppPreferencesProvider';

export function ConnectedRolesFlow() {
  const { t } = usePreferences();

  const flowNodes: Node[] = useMemo(
    () => [
      { id: 'director', position: { x: 175, y: 12 }, data: { label: t('المدير وغرفة العمليات', 'Director Console') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 700, background: '#1D1D1F', color: '#fff', border: 'none', width: 155 } },
      { id: 'crew', position: { x: 20, y: 108 }, data: { label: t('المتطوع والورديات', 'Field Crew') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#F5F5F7', color: '#1D1D1F', border: '1px solid #E5E5EA', width: 145 } },
      { id: 'speaker', position: { x: 180, y: 108 }, data: { label: t('المتحدث والـ PR', 'Speakers Desk') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#F5F5F7', color: '#1D1D1F', border: '1px solid #E5E5EA', width: 145 } },
      { id: 'sponsor', position: { x: 340, y: 108 }, data: { label: t('الراعي والمعرض', 'Sponsor Booth') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#F5F5F7', color: '#1D1D1F', border: '1px solid #E5E5EA', width: 145 } },
      { id: 'gate', position: { x: 95, y: 205 }, data: { label: t('البوابة الأوفلاين', 'Offline Gate') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 700, background: '#0071E3', color: '#fff', border: 'none', width: 145 } },
      { id: 'cert', position: { x: 265, y: 205 }, data: { label: t('الشهادة الموثقة', 'Audited Cert') }, style: { borderRadius: 10, padding: '8px 12px', fontSize: 11, fontWeight: 600, background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', width: 145 } },
    ],
    [t]
  );

  const flowEdges: Edge[] = useMemo(
    () => [
      { id: 'e1', source: 'crew', target: 'director', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#0071E3' }, style: { stroke: '#0071E3' } },
      { id: 'e2', source: 'speaker', target: 'director', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#0071E3' }, style: { stroke: '#0071E3' } },
      { id: 'e3', source: 'sponsor', target: 'director', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#0071E3' }, style: { stroke: '#0071E3' } },
      { id: 'e4', source: 'crew', target: 'gate', animated: true, style: { stroke: '#94A3B8' } },
      { id: 'e5', source: 'gate', target: 'cert', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#10B981' }, style: { stroke: '#10B981' } },
      { id: 'e6', source: 'sponsor', target: 'cert', animated: true, style: { stroke: '#94A3B8' } },
    ],
    []
  );

  return (
    <ReactFlow
      nodes={flowNodes}
      edges={flowEdges}
      fitView
      nodesDraggable={false}
      nodesConnectable={false}
      zoomOnScroll={false}
      style={{ backgroundColor: '#ffffff' }}
    >
      <Background gap={18} size={1} color="#E5E5EA" />
    </ReactFlow>
  );
}
