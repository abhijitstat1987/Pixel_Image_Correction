import { useState, useRef, useEffect } from "react";
import { Bell, Calendar, ChevronDown, ChevronRight } from "lucide-react";
import { NavLink } from "react-router";

const NAV_ITEMS = [
  { label: "Dashboard", to: "/" },
  {
    label: "Jobs",
    to: "/jobs",
    children: [
      { label: "New Job", to: "/jobs" },
      { label: "Single Pipeline", to: "/jobs/new/single" },
      { label: "Batch Processing", to: "/jobs/new/batch" },
    ],
  },
  { label: "SKU Master", to: "/sku-master" },
  { label: "Validation Sets", to: "/validation-sets" },
  {
    label: "Tools",
    to: null,
    children: [
      { label: "Orchestrator Agent", to: "/orchestrator" },
      { label: "Master Image Gen", to: "/master-images/generate" },
      { label: "Storage & Versions", to: "/storage" },
      { label: "Human Review", to: "/jobs/1/review" },
    ],
  },
  { label: "Reports", to: "/reports" },
  { label: "Configuration", to: "/configuration" },
];

function DropdownMenu({ items, onClose }: { items: { label: string; to: string }[]; onClose: () => void }) {
  return (
    <div className="absolute top-full left-0 mt-0 w-52 bg-[#1C2333] border border-[#30363D] rounded-lg shadow-xl py-1 z-50">
      {items.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onClose}
          className={({ isActive }) =>
            `flex items-center gap-2 px-4 py-2.5 text-sm transition-colors ${
              isActive ? "text-white bg-[#262D3B]" : "text-gray-300 hover:text-white hover:bg-[#262D3B]"
            }`
          }
        >
          <ChevronRight size={12} className="text-gray-500" />
          {item.label}
        </NavLink>
      ))}
    </div>
  );
}

export default function Navbar() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <header className="flex-shrink-0" style={{ background: "#0D1117" }}>
      <div ref={navRef} className="flex items-center h-14 px-5 gap-6">
        {/* Logo */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-8 h-8 rounded flex items-center justify-center bg-[#DC2626]">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="2" width="5" height="5" fill="white" opacity="0.9" />
              <rect x="9" y="2" width="5" height="5" fill="white" opacity="0.6" />
              <rect x="2" y="9" width="5" height="5" fill="white" opacity="0.6" />
              <rect x="9" y="9" width="5" height="5" fill="white" opacity="0.3" />
            </svg>
          </div>
          <span className="text-white font-semibold text-base">Pixel</span>
          <span className="text-gray-400 text-sm">| Image Correction Platform</span>
        </div>

        {/* Nav */}
        <nav className="flex items-center gap-1 flex-1">
          {NAV_ITEMS.map((item) => {
            if (item.children) {
              const isOpen = openMenu === item.label;
              return (
                <div key={item.label} className="relative">
                  <button
                    onClick={() => setOpenMenu(isOpen ? null : item.label)}
                    className={`flex items-center gap-1 px-3 py-4 text-sm font-medium transition-colors border-b-2 ${
                      isOpen ? "text-white border-[#DC2626]" : "text-gray-400 border-transparent hover:text-gray-200"
                    }`}
                  >
                    {item.label}
                    <ChevronDown size={12} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <DropdownMenu items={item.children} onClose={() => setOpenMenu(null)} />
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.to!}
                to={item.to!}
                end={item.to === "/"}
                onClick={() => setOpenMenu(null)}
                className={({ isActive }) =>
                  `px-3 py-4 text-sm font-medium transition-colors border-b-2 ${
                    isActive
                      ? "text-white border-[#DC2626]"
                      : "text-gray-400 border-transparent hover:text-gray-200"
                  }`
                }
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <button className="flex items-center gap-1.5 text-gray-300 text-sm bg-[#1C2333] border border-[#30363D] rounded-md px-3 py-1.5 hover:bg-[#262D3B]">
            <Calendar size={13} />
            <span>Last 30 days</span>
            <ChevronDown size={13} />
          </button>
          <button className="relative text-gray-400 hover:text-white p-1.5 rounded">
            <Bell size={18} />
            <span className="absolute top-0 right-0 w-2 h-2 bg-[#DC2626] rounded-full" />
          </button>
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-xs font-semibold">JD</div>
        </div>
      </div>
    </header>
  );
}
