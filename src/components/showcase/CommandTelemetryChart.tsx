'use client';

import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function CommandTelemetryChart({
  data,
}: {
  data: Array<{ time: string; door: number; leads: number }>;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <XAxis dataKey="time" tick={{ fontSize: 11 }} />
        <YAxis hide />
        <Tooltip />
        <Area
          type="monotone"
          dataKey="door"
          stroke="#0071E3"
          fill="#0071E3"
          fillOpacity={0.14}
          strokeWidth={2.5}
        />
        <Area
          type="monotone"
          dataKey="leads"
          stroke="#10B981"
          fill="#10B981"
          fillOpacity={0.14}
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
