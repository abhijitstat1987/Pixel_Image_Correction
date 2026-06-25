import { Download, RefreshCw, TrendingUp, TrendingDown, ArrowRight, Activity } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { PROCESSING_TRENDS, TOP_SKUS, PLATFORM_PERFORMANCE, RECENT_ACTIVITY } from "../data";
import { useApiData } from "../hooks";
import { getDashboard } from "../api";
import DataSourceBadge from "../components/DataSourceBadge";

const KPI = [
  { label: "Total Jobs", value: "1,284", delta: "+12% vs last month", up: true },
  { label: "Images Processed", value: "8,942", delta: "+8% vs last month", up: true },
  { label: "Corrections Applied", value: "3,671", delta: "+22% vs last month", up: true },
  { label: "Validation Pass Rate", value: "94.3%", delta: "+1.2% vs last month", up: true },
  { label: "Pending Human Review", value: "47", delta: "-31% vs last month", up: false },
  { label: "Avg Processing Time", value: "2.4s", delta: "+18% vs last month", up: true },
];

const JOB_STATUS = [
  { name: "Completed", value: 68, color: "#10B981" },
  { name: "In Progress", value: 14, color: "#3B82F6" },
  { name: "Pending", value: 8, color: "#F59E0B" },
  { name: "Failed", value: 3, color: "#EF4444" },
  { name: "Draft", value: 7, color: "#9CA3AF" },
];

interface DashboardData {
  trends: typeof PROCESSING_TRENDS;
  topSkus: typeof TOP_SKUS;
  platformPerf: typeof PLATFORM_PERFORMANCE;
  activity: typeof RECENT_ACTIVITY;
  kpis: typeof KPI;
}

const MOCK: DashboardData = {
  trends: PROCESSING_TRENDS,
  topSkus: TOP_SKUS,
  platformPerf: PLATFORM_PERFORMANCE,
  activity: RECENT_ACTIVITY,
  kpis: KPI,
};

export default function Dashboard() {
  const { data, source, refetch } = useApiData<DashboardData, any>(
    getDashboard,
    MOCK,
    (raw) => ({
      trends: raw.processing_trends ?? PROCESSING_TRENDS,
      topSkus: (raw.top_skus ?? TOP_SKUS).map((s: any) => ({ name: s.name, count: s.count })),
      platformPerf: (raw.platform_performance ?? PLATFORM_PERFORMANCE).map((p: any) => ({
        name: p.name, images: p.images, passRate: p.pass_rate ?? p.passRate, trend: p.trend,
      })),
      activity: raw.recent_activity ?? RECENT_ACTIVITY,
      kpis: [
        { label: "Total Images", value: String(raw.total_images_processed ?? "—"), delta: `+${raw.images_corrected_today ?? 0} today`, up: true },
        { label: "Pass Rate", value: `${raw.platform_pass_rate ?? "—"}%`, delta: "vs last month", up: true },
        { label: "Active Jobs", value: String(raw.active_jobs ?? "—"), delta: "in progress", up: true },
        { label: "Pending Review", value: String(raw.pending_review ?? "—"), delta: "in queue", up: false },
        { label: "Total SKUs", value: String(raw.total_skus ?? "—"), delta: "active", up: true },
        { label: "Avg Processing Time", value: "2.4s", delta: "+18% vs last month", up: true },
      ],
    }),
  );

  const maxSku = Math.max(...data.topSkus.map((s) => s.count), 1);

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-gray-900">Platform Overview</h1>
            <DataSourceBadge source={source} />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">All campaigns · All SKUs · All platforms</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50">
            <Download size={14} /> Export Report
          </button>
          <button onClick={refetch} className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50">
            <RefreshCw size={14} /> Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-6 gap-4">
        {data.kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-medium">{k.label}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{k.value}</p>
            <div className={`flex items-center gap-1 mt-1 text-xs ${k.up ? "text-emerald-600" : "text-red-500"}`}>
              {k.up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              <span>{k.delta}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-3 gap-4">
        {/* Trends */}
        <div className="col-span-2 bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">Processing Trends</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#9CA3AF" }} />
              <YAxis tick={{ fontSize: 11, fill: "#9CA3AF" }} />
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E5E7EB", fontSize: 12 }} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="images" stroke="#3B82F6" strokeWidth={2} dot={false} name="Images" />
              <Line type="monotone" dataKey="corrections" stroke="#DC2626" strokeWidth={2} dot={false} name="Corrections" />
              <Line type="monotone" dataKey="validations" stroke="#10B981" strokeWidth={2} dot={false} name="Validations" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Jobs by Status */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-800 mb-2">Jobs by Status</h3>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={JOB_STATUS} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" startAngle={90} endAngle={-270}>
                  {JOB_STATUS.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-1">
            {JOB_STATUS.map((s) => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
                  <span className="text-gray-600">{s.name}</span>
                </div>
                <span className="font-semibold text-gray-800">{s.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-3 gap-4">
        {/* Top SKUs */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-800 mb-3">Top SKUs by Volume</h3>
          <div className="space-y-3">
            {data.topSkus.map((sku) => (
              <div key={sku.name} className="flex items-center gap-3">
                <span className="text-xs text-gray-600 w-32 truncate">{sku.name}</span>
                <div className="flex-1 h-2 bg-gray-100 rounded-full">
                  <div className="h-full bg-[#DC2626] rounded-full" style={{ width: `${(sku.count / maxSku) * 100}%` }} />
                </div>
                <span className="text-xs font-semibold text-gray-800 w-8 text-right">{sku.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Platform Performance */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-800 mb-3">Platform Performance</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-gray-400 border-b border-gray-100">
                <th className="text-left pb-2 font-medium">Platform</th>
                <th className="text-left pb-2 font-medium">Images</th>
                <th className="text-left pb-2 font-medium">Pass Rate</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.platformPerf.map((p) => (
                <tr key={p.name}>
                  <td className="py-2 text-gray-700">{p.name}</td>
                  <td className="py-2 text-gray-500">{p.images}</td>
                  <td className="py-2">
                    <span className={`font-semibold ${p.passRate >= 95 ? "text-emerald-600" : p.passRate >= 90 ? "text-amber-500" : "text-red-500"}`}>{p.passRate}%</span>
                  </td>
                  <td className="py-2 text-gray-400 text-center">
                    {p.trend === "up" ? "↑" : p.trend === "down" ? "↓" : "→"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-800 mb-3">Recent Activity</h3>
          <div className="space-y-3">
            {data.activity.map((a, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                  <Activity size={13} className="text-gray-500" />
                </div>
                <div>
                  <p className="text-xs text-gray-700">{a.text}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
          <button className="mt-3 text-xs text-[#DC2626] font-medium flex items-center gap-1 hover:underline">
            View all activity <ArrowRight size={11} />
          </button>
        </div>
      </div>
    </div>
  );
}
