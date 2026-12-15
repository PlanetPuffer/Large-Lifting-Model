import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { WORKOUT_TYPES, labelOf } from "@/lib/labels";
import type { WorkoutType } from "@/lib/types";
import type { WeekTotal } from "@/lib/weeks";
import { useChartColors } from "./chartColors";

const weekLabel = (start: Date) => start.toLocaleDateString(undefined, { day: "numeric", month: "short" });

type WeeklyChartProps = { title: string; weeks: WeekTotal[]; metric: "count" | "minutes" };

export function WeeklyChart({ title, weeks, metric }: WeeklyChartProps) {
  const colors = useChartColors();
  const data = weeks.map((week, index) => ({
    label: weekLabel(week.start),
    value: week[metric],
    current: index === weeks.length - 1,
  }));
  const total = data.reduce((sum, week) => sum + week.value, 0);
  const unit = (value: number) => (metric === "minutes" ? "min" : value === 1 ? "workout" : "workouts");
  const ticks = niceTicks(Math.max(...data.map((week) => week.value)), metric);

  return (
    <figure className="grid gap-5 rounded-xl border bg-surface p-5 sm:p-6">
      <figcaption className="flex items-start justify-between gap-4">
        <span className="grid gap-2">
          <span className="eyebrow">{title}</span>
          <span className="flex items-baseline gap-1.5">
            <span className="stat text-4xl">{total}</span>
            <span className="text-sm font-semibold uppercase text-muted">{unit(total)}</span>
          </span>
        </span>
      </figcaption>
      <div className="h-44" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 176 }}>
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -12 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke={colors.grid} strokeDasharray="2 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: colors.muted, fontSize: 11 }} tickMargin={8} />
            <YAxis
              allowDecimals={false}
              domain={[0, ticks.at(-1)!]}
              ticks={ticks}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fill: colors.muted, fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: colors.fg, fillOpacity: 0.05 }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !point) return null;
                return (
                  <TooltipCard
                    title={point.current ? "This week" : `Week of ${point.label}`}
                    value={`${point.value} ${unit(point.value)}`}
                  />
                );
              }}
            />
            <Bar
              dataKey="value"
              fill={colors.mark}
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
              shape={(props: BarShapeProps) => (
                <Rectangle {...props} fillOpacity={props.index === data.length - 1 ? 1 : 0.6} />
              )}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}, last 8 weeks</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            <th scope="col">{metric === "minutes" ? "Minutes" : "Workouts"}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((week) => (
            <tr key={week.label}>
              <th scope="row">{week.label}</th>
              <td>{week.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function TypeSplitChart({ split, className }: { split: { type: WorkoutType; count: number }[]; className?: string }) {
  const colors = useChartColors();
  const data = split.map(({ type, count }) => ({ label: labelOf(WORKOUT_TYPES, type) ?? type, count }));
  const total = data.reduce((sum, row) => sum + row.count, 0);

  return (
    <figure className={`grid content-start gap-5 rounded-xl border bg-surface p-5 sm:p-6 ${className ?? ""}`}>
      <figcaption className="flex items-start justify-between gap-4">
        <span className="grid gap-2">
          <span className="eyebrow">Type split</span>
          <span className="flex items-baseline gap-1.5">
            <span className="stat text-4xl">{data.length}</span>
            <span className="text-sm font-semibold uppercase text-muted">{data.length === 1 ? "type" : "types"}</span>
          </span>
        </span>
      </figcaption>
      {total === 0 ? (
        <p className="grid h-44 place-items-center rounded-lg border border-dashed text-sm text-muted">
          Nothing completed in the last 8 weeks
        </p>
      ) : (
        <div style={{ height: data.length * 32 + 8 }} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: data.length * 32 + 8 }}>
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, bottom: 4, left: 0 }} accessibilityLayer={false}>
              <XAxis type="number" hide allowDecimals={false} domain={[0, "dataMax"]} />
              <YAxis
                type="category"
                dataKey="label"
                width={96}
                tickLine={false}
                axisLine={false}
                tick={{ fill: colors.fg, fontSize: 13 }}
              />
              <Tooltip
                cursor={{ fill: colors.fg, fillOpacity: 0.05 }}
                content={({ active, payload }) => {
                  const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
                  if (!active || !row) return null;
                  const share = Math.round((row.count / total) * 100);
                  return <TooltipCard title={row.label} value={`${row.count} ${row.count === 1 ? "workout" : "workouts"} · ${share}%`} />;
                }}
              />
              <Bar dataKey="count" fill={colors.mark} radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
                <LabelList dataKey="count" position="right" offset={8} fill={colors.muted} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <table className="sr-only">
        <caption>Completed workouts by type, last 8 weeks</caption>
        <thead>
          <tr>
            <th scope="col">Type</th>
            <th scope="col">Workouts</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Round steps up to a little past the busiest week. A floor keeps one quiet workout from filling the chart. */
function niceTicks(max: number, metric: "count" | "minutes") {
  const step = metric === "minutes" ? (max > 240 ? 120 : 60) : max > 6 ? 2 : 1;
  const top = Math.max(step * Math.ceil(max / step), metric === "minutes" ? 120 : 3);
  return Array.from({ length: top / step + 1 }, (_, index) => index * step);
}

function TooltipCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-md border bg-surface px-3 py-2 shadow-pop">
      <p className="text-xs text-muted">{title}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}
