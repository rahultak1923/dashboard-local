import React, { useState, useMemo, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Save,
  RotateCcw,
  Search,
  CheckCircle2,
} from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";

const MASTER_STORAGE_KEY = "contentpulse_clients";
const PLANNER_STORAGE_KEY = "dw_client_content_charts_v1";
const CUSTOM_SHEETS_KEY = "dw_custom_working_sheets_v1";
const CUSTOM_OPTIONS_KEY = "dw_sheet_extra_options_v1";
const GOOGLE_SHEET_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxJgpyowXyYW_V4txwKijuc3PM2BJoEHQYnnMwvsEYt4K81oEkyWbCQ1WcMhrw2U0xB7A/exec";

const DEFAULT_CLIENTS = [
  { id: "bansal", name: "Bansal", billingDay: 1 },
  { id: "ramakant", name: "Ramakant", billingDay: 5 },
  { id: "mittal", name: "Mittal", billingDay: 10 },
  { id: "nanuwala", name: "Nanuwala", billingDay: 10 },
  { id: "taazafal", name: "Taaza Fal", billingDay: 10 },
  { id: "rajapark", name: "Raja Park", billingDay: 1 },
  { id: "archana", name: "Archana Hospital", billingDay: 15 },
  { id: "nikki", name: "Nikki's Pride", billingDay: 1 },
  { id: "mgc", name: "MGC Kart", billingDay: 1 },
  { id: "induli", name: "Induli", billingDay: 1 },
  { id: "jinee", name: "Jinee", billingDay: 1 },
  { id: "hayat", name: "Hayat", billingDay: 20 },
  { id: "pietra", name: "Pietra", billingDay: 1 },
  { id: "brothers-khatu", name: "Brothers Khatu", billingDay: 22 },
  { id: "brothers-mahua", name: "Brothers Mahua", billingDay: 22 },
  { id: "brothers-kukas", name: "Brothers Kukas", billingDay: 22 },
  { id: "archerior", name: "Archerior", billingDay: 1 },
];

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const SLOT_META = {
  reel: { short: "R", prefix: "Reel", bg: "#E0F2FE", color: "#0369A1", border: "#7DD3FC" },
  story: { short: "S", prefix: "Story", bg: "#F3E8FF", color: "#7E22CE", border: "#D8B4FE" },
  carousel: { short: "C", prefix: "Carousel", bg: "#DCFCE7", color: "#15803D", border: "#86EFAC" },
};

const pad2 = (n) => String(n).padStart(2, "0");

const loadClients = () => {
  try {
    const rawMaster = localStorage.getItem(MASTER_STORAGE_KEY);
    if (rawMaster) {
      const parsed = JSON.parse(rawMaster);
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map((c, idx) => ({
          id: c.id || `${String(c.name || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
          name: c.name,
          billingDay: Math.min(31, Math.max(1, Number(c.billingDay ?? c.startDay) || 1)),
        }));
      }
    }
    const rawPlanner = localStorage.getItem(PLANNER_STORAGE_KEY);
    if (rawPlanner) {
      const parsed = JSON.parse(rawPlanner);
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map((c, idx) => ({
          id: c.id || `${String(c.name || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
          name: c.name,
          billingDay: Math.min(31, Math.max(1, Number(c.startDay ?? c.billingDay) || 1)),
        }));
      }
    }
    return DEFAULT_CLIENTS;
  } catch {
    return DEFAULT_CLIENTS;
  }
};

const loadAllCustomSheets = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_SHEETS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const loadExtraOptions = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_OPTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      reel: Array.isArray(parsed.reel) ? parsed.reel : [],
      story: Array.isArray(parsed.story) ? parsed.story : [],
      carousel: Array.isArray(parsed.carousel) ? parsed.carousel : [],
    };
  } catch {
    return { reel: [], story: [], carousel: [] };
  }
};

export default function CreateWorkingSheetPage({ searchQuery = "" }) {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1); // February 2027 default

  const [clients, setClients] = useState(loadClients);
  const [allSheets, setAllSheets] = useState(loadAllCustomSheets);
  const [extraOptions, setExtraOptions] = useState(loadExtraOptions);
  const [clientFilter, setClientFilter] = useState("ALL");
  const [localSearch, setLocalSearch] = useState("");
  const [savingToSheet, setSavingToSheet] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const monthKey = `${year}-${pad2(month + 1)}`;
  const [draft, setDraft] = useState(() => allSheets[monthKey] || {});

  useEffect(() => {
    const latest = loadAllCustomSheets();
    setAllSheets(latest);
    setDraft(latest[monthKey] || {});
  }, [monthKey]);

  useEffect(() => {
    const syncClients = () => setClients(loadClients());
    window.addEventListener("storage", syncClients);
    window.addEventListener("dw_clients_updated", syncClients);
    return () => {
      window.removeEventListener("storage", syncClients);
      window.removeEventListener("dw_clients_updated", syncClients);
    };
  }, []);

  const query = `${searchQuery} ${localSearch}`.trim().toLowerCase();

  const visibleClients = useMemo(() => {
    return clients.filter((c) => {
      if (clientFilter !== "ALL" && c.name !== clientFilter) return false;
      if (query && !c.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [clients, clientFilter, query]);

  const totalDays = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);

  const monthDays = useMemo(() => {
    return Array.from({ length: totalDays }, (_, idx) => {
      const d = idx + 1;
      const dt = new Date(year, month, d);
      const weekday = dt.getDay();
      const iso = `${year}-${pad2(month + 1)}-${pad2(d)}`;
      return {
        day: d,
        iso,
        weekday,
        dayName: DAY_SHORT[weekday],
        dateLabel: `${pad2(d)} ${MONTH_NAMES[month].slice(0, 3)} ${year}`,
        isOff: weekday === 0,
      };
    });
  }, [year, month, totalDays]);

  const changeMonth = (delta) => {
    const dt = new Date(year, month + delta, 1);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth());
  };

  const getOptionsForSlot = (slot) => {
    const prefix = SLOT_META[slot].prefix;
    const base = Array.from({ length: 10 }, (_, i) => `${prefix} ${i + 1}`);
    const extra = extraOptions[slot] || [];
    return [...new Set([...base, ...extra])];
  };

  const handleCellChange = (iso, clientName, slot, value) => {
    if (value === "__ADD_MORE__") {
      const prefix = SLOT_META[slot].prefix;
      const nextNum = 11 + (extraOptions[slot]?.length || 0);
      const custom = window.prompt(`Naya ${prefix} option likhein:`, `${prefix} ${nextNum}`);
      if (!custom || !custom.trim()) return;
      const cleanVal = custom.trim();

      setExtraOptions((prev) => {
        const updated = {
          ...prev,
          [slot]: [...new Set([...(prev[slot] || []), cleanVal])],
        };
        try {
          localStorage.setItem(CUSTOM_OPTIONS_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });

      value = cleanVal;
    }

    setSavedToast(false);
    setDraft((prev) => {
      const dayMap = prev[iso] || {};
      const clientMap = dayMap[clientName] || { reel: "", story: "", carousel: "" };
      return {
        ...prev,
        [iso]: {
          ...dayMap,
          [clientName]: {
            ...clientMap,
            [slot]: value,
          },
        },
      };
    });
  };

  const handleSaveSheet = async () => {
    const nextAll = { ...allSheets, [monthKey]: draft };
    setAllSheets(nextAll);
    try {
      localStorage.setItem(CUSTOM_SHEETS_KEY, JSON.stringify(nextAll));
      window.dispatchEvent(new Event("dw_working_sheets_updated"));
    } catch {
      // ignore storage errors
    }

    if (GOOGLE_SHEET_SCRIPT_URL && GOOGLE_SHEET_SCRIPT_URL.startsWith("https://")) {
      setSavingToSheet(true);
      try {
        const sheetName = `${MONTH_NAMES[month]} ${year}`;
        await fetch(GOOGLE_SHEET_SCRIPT_URL, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            sheetName,
            clients: visibleClients,
            monthDays,
            draft,
          }),
        });
      } catch (err) {
        console.error("Google Sheet sync error:", err);
      } finally {
        setSavingToSheet(false);
      }
    }

    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleClearMonth = () => {
    setDraft({});
    const nextAll = { ...allSheets };
    delete nextAll[monthKey];
    setAllSheets(nextAll);
    try {
      localStorage.setItem(CUSTOM_SHEETS_KEY, JSON.stringify(nextAll));
      window.dispatchEvent(new Event("dw_working_sheets_updated"));
    } catch {
      // ignore storage errors
    }
  };

  const totalTableWidth = 148 + visibleClients.length * 246;

  return (
    <div style={{ width: "100%", maxWidth: "100%", padding: "0 4px 16px 4px", fontFamily: bodyFont, boxSizing: "border-box" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <PageHeader
          title="Create Working Sheet"
          subtitle="Dropdown se R, S, C select karein — Save karte hi Google Sheet me month tab banega"
        />

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handleClearMonth}
            style={{
              ...primaryBtn,
              background: T.surface,
              color: T.textSoft,
              border: `1px solid ${T.border}`,
              padding: "6px 10px",
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <RotateCcw size={13} /> Clear Month
          </button>

          <button
            type="button"
            disabled={savingToSheet}
            onClick={handleSaveSheet}
            style={{
              ...primaryBtn,
              padding: "6px 14px",
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            {savedToast ? <CheckCircle2 size={14} /> : <Save size={14} />}
            {savingToSheet ? "Saving..." : savedToast ? "Saved!" : "Save Sheet"}
          </button>

          <button
            type="button"
            onClick={() => changeMonth(-1)}
            style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "6px 8px" }}
          >
            <ChevronLeft size={14} />
          </button>
          <span
            style={{
              fontFamily: displayFont,
              fontWeight: 700,
              fontSize: 13,
              minWidth: 122,
              textAlign: "center",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
            }}
          >
            <CalendarDays size={14} color={T.primary} />
            {MONTH_NAMES[month]} {year}
          </span>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "6px 8px" }}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Compact Toolbar */}
      <div
        style={cardStyle({
          padding: "8px 10px",
          marginBottom: 8,
          border: `1px solid ${T.border}`,
          borderRadius: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        })}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            style={{ padding: "5px 8px", borderRadius: 7, border: `1px solid ${T.border}`, background: T.bg, fontSize: 11.5, fontWeight: 600 }}
          >
            <option value="ALL">All Clients ({clients.length})</option>
            {clients.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>

          <div style={{ display: "flex", alignItems: "center", gap: 5, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 7, padding: "4px 8px" }}>
            <Search size={12} color={T.textFaint} />
            <input
              type="text"
              placeholder="Search client..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              style={{ border: "none", outline: "none", background: "transparent", fontSize: 11.5, width: 130 }}
            />
          </div>
        </div>

        <div style={{ fontSize: 10.5, fontFamily: monoFont, color: T.textSoft }}>
          Sheet Tab: <b>{MONTH_NAMES[month]} {year}</b> • Local key: <b>{CUSTOM_SHEETS_KEY}</b>
        </div>
      </div>

      {/* Editable Dropdown Matrix Table */}
      <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden", width: "100%" })}>
        <div style={{ overflowX: "auto", overflowY: "auto", maxHeight: "calc(100vh - 195px)", width: "100%" }}>
          <table style={{ width: "100%", minWidth: totalTableWidth, tableLayout: "fixed", borderCollapse: "collapse" }}>
            <colgroup>
              <col style={{ width: 98 }} />
              <col style={{ width: 50 }} />
              {visibleClients.map((c) => (
                <React.Fragment key={`${c.id}-col`}>
                  <col style={{ width: 80 }} />
                  <col style={{ width: 80 }} />
                  <col style={{ width: 86 }} />
                </React.Fragment>
              ))}
            </colgroup>
            <thead>
              <tr style={{ background: "#0F294A", color: "#fff", position: "sticky", top: 0, zIndex: 4 }}>
                <th
                  rowSpan={2}
                  style={{
                    position: "sticky",
                    left: 0,
                    background: "#0F294A",
                    zIndex: 6,
                    padding: "7px 8px",
                    textAlign: "left",
                    fontSize: 11,
                    borderBottom: "1px solid rgba(255,255,255,0.2)",
                  }}
                >
                  Date
                </th>
                <th
                  rowSpan={2}
                  style={{
                    position: "sticky",
                    left: 98,
                    background: "#0F294A",
                    zIndex: 6,
                    padding: "7px 4px",
                    textAlign: "left",
                    fontSize: 11,
                    borderLeft: "1px solid rgba(255,255,255,0.12)",
                    borderBottom: "1px solid rgba(255,255,255,0.2)",
                  }}
                >
                  Day
                </th>
                {visibleClients.map((c) => (
                  <th
                    key={c.id}
                    colSpan={3}
                    style={{
                      padding: "6px 4px",
                      textAlign: "center",
                      fontSize: 11,
                      fontWeight: 700,
                      borderLeft: "2px solid rgba(255,255,255,0.22)",
                      borderBottom: "1px solid rgba(255,255,255,0.15)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {c.name}
                    <span style={{ display: "block", fontSize: 9, fontWeight: 500, opacity: 0.78 }}>
                      Bill: {c.billingDay}th
                    </span>
                  </th>
                ))}
              </tr>

              <tr style={{ background: "#163A66", color: "#fff", position: "sticky", top: 38, zIndex: 4 }}>
                {visibleClients.map((c) => (
                  <React.Fragment key={`${c.id}-sub`}>
                    <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "2px solid rgba(255,255,255,0.22)" }}>R</th>
                    <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>S</th>
                    <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>C</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>

            <tbody>
              {monthDays.map((d) => (
                <tr
                  key={d.iso}
                  style={{
                    background: d.isOff ? "#F8FAFC" : T.surface,
                    borderBottom: `1px solid ${T.border}`,
                  }}
                >
                  <td
                    style={{
                      position: "sticky",
                      left: 0,
                      background: d.isOff ? "#F1F5F9" : T.surface,
                      zIndex: 2,
                      padding: "5px 8px",
                      fontFamily: monoFont,
                      fontSize: 10.5,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {d.dateLabel}
                  </td>
                  <td
                    style={{
                      position: "sticky",
                      left: 98,
                      background: d.isOff ? "#F1F5F9" : T.surface,
                      zIndex: 2,
                      padding: "5px 4px",
                      fontSize: 10.5,
                      fontWeight: 600,
                      borderLeft: `1px solid ${T.border}`,
                      color: d.isOff ? T.textFaint : T.text,
                    }}
                  >
                    {d.dayName}
                  </td>

                  {visibleClients.map((c) => {
                    const cellVals = draft?.[d.iso]?.[c.name] || { reel: "", story: "", carousel: "" };
                    return (
                      <React.Fragment key={`${c.id}-${d.iso}`}>
                        {["reel", "story", "carousel"].map((slot, sIdx) => {
                          const meta = SLOT_META[slot];
                          const val = cellVals[slot] || "";
                          const opts = getOptionsForSlot(slot);

                          return (
                            <td
                              key={slot}
                              style={{
                                borderLeft: sIdx === 0 ? `2px solid ${T.border}` : `1px solid ${T.border}`,
                                padding: "3px 3px",
                                background: d.isOff ? "#F8FAFC" : "transparent",
                              }}
                            >
                              <select
                                value={val}
                                onChange={(e) => handleCellChange(d.iso, c.name, slot, e.target.value)}
                                style={{
                                  width: "100%",
                                  boxSizing: "border-box",
                                  border: `1px solid ${val ? meta.border : "#E2E8F0"}`,
                                  borderRadius: 5,
                                  padding: "3px 2px",
                                  fontSize: 10,
                                  fontWeight: val ? 700 : 600,
                                  textAlign: "center",
                                  background: val ? meta.bg : "transparent",
                                  color: val ? meta.color : T.textFaint,
                                  cursor: "pointer",
                                  outline: "none",
                                }}
                              >
                                <option value="">{meta.short}</option>
                                {opts.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                <option value="__ADD_MORE__">+ Add more...</option>
                              </select>
                            </td>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// import React, { useState, useMemo, useEffect } from "react";
// import {
//   ChevronLeft,
//   ChevronRight,
//   CalendarDays,
//   Save,
//   RotateCcw,
//   Search,
//   CheckCircle2,
// } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";

// const MASTER_STORAGE_KEY = "contentpulse_clients";
// const PLANNER_STORAGE_KEY = "dw_client_content_charts_v1";
// const CUSTOM_SHEETS_KEY = "dw_custom_working_sheets_v1";
// const CUSTOM_OPTIONS_KEY = "dw_sheet_extra_options_v1";

// const DEFAULT_CLIENTS = [
//   { id: "bansal", name: "Bansal", billingDay: 1 },
//   { id: "ramakant", name: "Ramakant", billingDay: 5 },
//   { id: "mittal", name: "Mittal", billingDay: 10 },
//   { id: "nanuwala", name: "Nanuwala", billingDay: 10 },
//   { id: "taazafal", name: "Taaza Fal", billingDay: 10 },
//   { id: "rajapark", name: "Raja Park", billingDay: 1 },
//   { id: "archana", name: "Archana Hospital", billingDay: 15 },
//   { id: "nikki", name: "Nikki's Pride", billingDay: 1 },
//   { id: "mgc", name: "MGC Kart", billingDay: 1 },
//   { id: "induli", name: "Induli", billingDay: 1 },
//   { id: "jinee", name: "Jinee", billingDay: 1 },
//   { id: "hayat", name: "Hayat", billingDay: 20 },
//   { id: "pietra", name: "Pietra", billingDay: 1 },
//   { id: "brothers-khatu", name: "Brothers Khatu", billingDay: 22 },
//   { id: "brothers-mahua", name: "Brothers Mahua", billingDay: 22 },
//   { id: "brothers-kukas", name: "Brothers Kukas", billingDay: 22 },
//   { id: "archerior", name: "Archerior", billingDay: 1 },
// ];

// const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// const MONTH_NAMES = [
//   "January", "February", "March", "April", "May", "June",
//   "July", "August", "September", "October", "November", "December",
// ];

// const SLOT_META = {
//   reel: { short: "R", prefix: "Reel", bg: "#E0F2FE", color: "#0369A1", border: "#7DD3FC" },
//   story: { short: "S", prefix: "Story", bg: "#F3E8FF", color: "#7E22CE", border: "#D8B4FE" },
//   carousel: { short: "C", prefix: "Carousel", bg: "#DCFCE7", color: "#15803D", border: "#86EFAC" },
// };

// const pad2 = (n) => String(n).padStart(2, "0");

// const loadClients = () => {
//   try {
//     const rawMaster = localStorage.getItem(MASTER_STORAGE_KEY);
//     if (rawMaster) {
//       const parsed = JSON.parse(rawMaster);
//       if (Array.isArray(parsed) && parsed.length) {
//         return parsed.map((c, idx) => ({
//           id: c.id || `${String(c.name || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
//           name: c.name,
//           billingDay: Math.min(31, Math.max(1, Number(c.billingDay ?? c.startDay) || 1)),
//         }));
//       }
//     }
//     const rawPlanner = localStorage.getItem(PLANNER_STORAGE_KEY);
//     if (rawPlanner) {
//       const parsed = JSON.parse(rawPlanner);
//       if (Array.isArray(parsed) && parsed.length) {
//         return parsed.map((c, idx) => ({
//           id: c.id || `${String(c.name || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
//           name: c.name,
//           billingDay: Math.min(31, Math.max(1, Number(c.startDay ?? c.billingDay) || 1)),
//         }));
//       }
//     }
//     return DEFAULT_CLIENTS;
//   } catch {
//     return DEFAULT_CLIENTS;
//   }
// };

// const loadAllCustomSheets = () => {
//   try {
//     const raw = localStorage.getItem(CUSTOM_SHEETS_KEY);
//     const parsed = raw ? JSON.parse(raw) : {};
//     return parsed && typeof parsed === "object" ? parsed : {};
//   } catch {
//     return {};
//   }
// };

// const loadExtraOptions = () => {
//   try {
//     const raw = localStorage.getItem(CUSTOM_OPTIONS_KEY);
//     const parsed = raw ? JSON.parse(raw) : {};
//     return {
//       reel: Array.isArray(parsed.reel) ? parsed.reel : [],
//       story: Array.isArray(parsed.story) ? parsed.story : [],
//       carousel: Array.isArray(parsed.carousel) ? parsed.carousel : [],
//     };
//   } catch {
//     return { reel: [], story: [], carousel: [] };
//   }
// };

// export default function CreateWorkingSheetPage({ searchQuery = "" }) {
//   const [year, setYear] = useState(2027);
//   const [month, setMonth] = useState(1); // February 2027 default

//   const [clients, setClients] = useState(loadClients);
//   const [allSheets, setAllSheets] = useState(loadAllCustomSheets);
//   const [extraOptions, setExtraOptions] = useState(loadExtraOptions);
//   const [clientFilter, setClientFilter] = useState("ALL");
//   const [localSearch, setLocalSearch] = useState("");
//   const [savedToast, setSavedToast] = useState(false);

//   const monthKey = `${year}-${pad2(month + 1)}`;
//   const [draft, setDraft] = useState(() => allSheets[monthKey] || {});

//   useEffect(() => {
//     const latest = loadAllCustomSheets();
//     setAllSheets(latest);
//     setDraft(latest[monthKey] || {});
//   }, [monthKey]);

//   useEffect(() => {
//     const syncClients = () => setClients(loadClients());
//     window.addEventListener("storage", syncClients);
//     window.addEventListener("dw_clients_updated", syncClients);
//     return () => {
//       window.removeEventListener("storage", syncClients);
//       window.removeEventListener("dw_clients_updated", syncClients);
//     };
//   }, []);

//   const query = `${searchQuery} ${localSearch}`.trim().toLowerCase();

//   const visibleClients = useMemo(() => {
//     return clients.filter((c) => {
//       if (clientFilter !== "ALL" && c.name !== clientFilter) return false;
//       if (query && !c.name.toLowerCase().includes(query)) return false;
//       return true;
//     });
//   }, [clients, clientFilter, query]);

//   const totalDays = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);

//   const monthDays = useMemo(() => {
//     return Array.from({ length: totalDays }, (_, idx) => {
//       const d = idx + 1;
//       const dt = new Date(year, month, d);
//       const weekday = dt.getDay();
//       const iso = `${year}-${pad2(month + 1)}-${pad2(d)}`;
//       return {
//         day: d,
//         iso,
//         weekday,
//         dayName: DAY_SHORT[weekday],
//         dateLabel: `${pad2(d)} ${MONTH_NAMES[month].slice(0, 3)} ${year}`,
//         isOff: weekday === 0,
//       };
//     });
//   }, [year, month, totalDays]);

//   const changeMonth = (delta) => {
//     const dt = new Date(year, month + delta, 1);
//     setYear(dt.getFullYear());
//     setMonth(dt.getMonth());
//   };

//   const getOptionsForSlot = (slot) => {
//     const prefix = SLOT_META[slot].prefix;
//     const base = Array.from({ length: 10 }, (_, i) => `${prefix} ${i + 1}`);
//     const extra = extraOptions[slot] || [];
//     return [...new Set([...base, ...extra])];
//   };

//   const handleCellChange = (iso, clientName, slot, value) => {
//     if (value === "__ADD_MORE__") {
//       const prefix = SLOT_META[slot].prefix;
//       const nextNum = 11 + (extraOptions[slot]?.length || 0);
//       const custom = window.prompt(`Naya ${prefix} option likhein:`, `${prefix} ${nextNum}`);
//       if (!custom || !custom.trim()) return;
//       const cleanVal = custom.trim();

//       setExtraOptions((prev) => {
//         const updated = {
//           ...prev,
//           [slot]: [...new Set([...(prev[slot] || []), cleanVal])],
//         };
//         try {
//           localStorage.setItem(CUSTOM_OPTIONS_KEY, JSON.stringify(updated));
//         } catch {
//           // ignore
//         }
//         return updated;
//       });

//       value = cleanVal;
//     }

//     setSavedToast(false);
//     setDraft((prev) => {
//       const dayMap = prev[iso] || {};
//       const clientMap = dayMap[clientName] || { reel: "", story: "", carousel: "" };
//       return {
//         ...prev,
//         [iso]: {
//           ...dayMap,
//           [clientName]: {
//             ...clientMap,
//             [slot]: value,
//           },
//         },
//       };
//     });
//   };

//   const handleSaveSheet = () => {
//     const nextAll = { ...allSheets, [monthKey]: draft };
//     setAllSheets(nextAll);
//     try {
//       localStorage.setItem(CUSTOM_SHEETS_KEY, JSON.stringify(nextAll));
//       window.dispatchEvent(new Event("dw_working_sheets_updated"));
//     } catch {
//       // ignore storage errors
//     }
//     setSavedToast(true);
//     setTimeout(() => setSavedToast(false), 2500);
//   };

//   const handleClearMonth = () => {
//     setDraft({});
//     const nextAll = { ...allSheets };
//     delete nextAll[monthKey];
//     setAllSheets(nextAll);
//     try {
//       localStorage.setItem(CUSTOM_SHEETS_KEY, JSON.stringify(nextAll));
//       window.dispatchEvent(new Event("dw_working_sheets_updated"));
//     } catch {
//       // ignore storage errors
//     }
//   };

//   const totalTableWidth = 148 + visibleClients.length * 246;

//   return (
//     <div style={{ width: "100%", maxWidth: "100%", padding: "0 4px 16px 4px", fontFamily: bodyFont, boxSizing: "border-box" }}>
//       <div
//         style={{
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           marginBottom: 8,
//           flexWrap: "wrap",
//           gap: 8,
//         }}
//       >
//         <PageHeader
//           title="Create Working Sheet"
//           subtitle="Dropdown se Reel (R), Story (S), Carousel (C) select karein — Save karte hi browser storage me save hoga"
//         />

//         <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
//           <button
//             type="button"
//             onClick={handleClearMonth}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.textSoft,
//               border: `1px solid ${T.border}`,
//               padding: "6px 10px",
//               fontSize: 12,
//               display: "inline-flex",
//               alignItems: "center",
//               gap: 5,
//             }}
//           >
//             <RotateCcw size={13} /> Clear Month
//           </button>

//           <button
//             type="button"
//             onClick={handleSaveSheet}
//             style={{
//               ...primaryBtn,
//               padding: "6px 14px",
//               fontSize: 12,
//               display: "inline-flex",
//               alignItems: "center",
//               gap: 5,
//             }}
//           >
//             {savedToast ? <CheckCircle2 size={14} /> : <Save size={14} />}
//             {savedToast ? "Saved!" : "Save Sheet"}
//           </button>

//           <button
//             type="button"
//             onClick={() => changeMonth(-1)}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "6px 8px" }}
//           >
//             <ChevronLeft size={14} />
//           </button>
//           <span
//             style={{
//               fontFamily: displayFont,
//               fontWeight: 700,
//               fontSize: 13,
//               minWidth: 122,
//               textAlign: "center",
//               display: "inline-flex",
//               alignItems: "center",
//               justifyContent: "center",
//               gap: 5,
//             }}
//           >
//             <CalendarDays size={14} color={T.primary} />
//             {MONTH_NAMES[month]} {year}
//           </span>
//           <button
//             type="button"
//             onClick={() => changeMonth(1)}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "6px 8px" }}
//           >
//             <ChevronRight size={14} />
//           </button>
//         </div>
//       </div>

//       {/* Compact Toolbar */}
//       <div
//         style={cardStyle({
//           padding: "8px 10px",
//           marginBottom: 8,
//           border: `1px solid ${T.border}`,
//           borderRadius: 10,
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           flexWrap: "wrap",
//           gap: 8,
//         })}
//       >
//         <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
//           <select
//             value={clientFilter}
//             onChange={(e) => setClientFilter(e.target.value)}
//             style={{ padding: "5px 8px", borderRadius: 7, border: `1px solid ${T.border}`, background: T.bg, fontSize: 11.5, fontWeight: 600 }}
//           >
//             <option value="ALL">All Clients ({clients.length})</option>
//             {clients.map((c) => (
//               <option key={c.id} value={c.name}>{c.name}</option>
//             ))}
//           </select>

//           <div style={{ display: "flex", alignItems: "center", gap: 5, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 7, padding: "4px 8px" }}>
//             <Search size={12} color={T.textFaint} />
//             <input
//               type="text"
//               placeholder="Search client..."
//               value={localSearch}
//               onChange={(e) => setLocalSearch(e.target.value)}
//               style={{ border: "none", outline: "none", background: "transparent", fontSize: 11.5, width: 130 }}
//             />
//           </div>
//         </div>

//         <div style={{ fontSize: 10.5, fontFamily: monoFont, color: T.textSoft }}>
//           Saved in localStorage key: <b>{CUSTOM_SHEETS_KEY}</b>
//         </div>
//       </div>

//       {/* Editable Dropdown Matrix Table */}
//       <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden", width: "100%" })}>
//         <div style={{ overflowX: "auto", overflowY: "auto", maxHeight: "calc(100vh - 195px)", width: "100%" }}>
//           <table style={{ width: "100%", minWidth: totalTableWidth, tableLayout: "fixed", borderCollapse: "collapse" }}>
//             <colgroup>
//               <col style={{ width: 98 }} />
//               <col style={{ width: 50 }} />
//               {visibleClients.map((c) => (
//                 <React.Fragment key={`${c.id}-col`}>
//                   <col style={{ width: 80 }} />
//                   <col style={{ width: 80 }} />
//                   <col style={{ width: 86 }} />
//                 </React.Fragment>
//               ))}
//             </colgroup>
//             <thead>
//               <tr style={{ background: "#0F294A", color: "#fff", position: "sticky", top: 0, zIndex: 4 }}>
//                 <th
//                   rowSpan={2}
//                   style={{
//                     position: "sticky",
//                     left: 0,
//                     background: "#0F294A",
//                     zIndex: 6,
//                     padding: "7px 8px",
//                     textAlign: "left",
//                     fontSize: 11,
//                     borderBottom: "1px solid rgba(255,255,255,0.2)",
//                   }}
//                 >
//                   Date
//                 </th>
//                 <th
//                   rowSpan={2}
//                   style={{
//                     position: "sticky",
//                     left: 98,
//                     background: "#0F294A",
//                     zIndex: 6,
//                     padding: "7px 4px",
//                     textAlign: "left",
//                     fontSize: 11,
//                     borderLeft: "1px solid rgba(255,255,255,0.12)",
//                     borderBottom: "1px solid rgba(255,255,255,0.2)",
//                   }}
//                 >
//                   Day
//                 </th>
//                 {visibleClients.map((c) => (
//                   <th
//                     key={c.id}
//                     colSpan={3}
//                     style={{
//                       padding: "6px 4px",
//                       textAlign: "center",
//                       fontSize: 11,
//                       fontWeight: 700,
//                       borderLeft: "2px solid rgba(255,255,255,0.22)",
//                       borderBottom: "1px solid rgba(255,255,255,0.15)",
//                       overflow: "hidden",
//                       textOverflow: "ellipsis",
//                       whiteSpace: "nowrap",
//                     }}
//                   >
//                     {c.name}
//                     <span style={{ display: "block", fontSize: 9, fontWeight: 500, opacity: 0.78 }}>
//                       Bill: {c.billingDay}th
//                     </span>
//                   </th>
//                 ))}
//               </tr>

//               <tr style={{ background: "#163A66", color: "#fff", position: "sticky", top: 38, zIndex: 4 }}>
//                 {visibleClients.map((c) => (
//                   <React.Fragment key={`${c.id}-sub`}>
//                     <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "2px solid rgba(255,255,255,0.22)" }}>R</th>
//                     <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>S</th>
//                     <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>C</th>
//                   </React.Fragment>
//                 ))}
//               </tr>
//             </thead>

//             <tbody>
//               {monthDays.map((d) => (
//                 <tr
//                   key={d.iso}
//                   style={{
//                     background: d.isOff ? "#F8FAFC" : T.surface,
//                     borderBottom: `1px solid ${T.border}`,
//                   }}
//                 >
//                   <td
//                     style={{
//                       position: "sticky",
//                       left: 0,
//                       background: d.isOff ? "#F1F5F9" : T.surface,
//                       zIndex: 2,
//                       padding: "5px 8px",
//                       fontFamily: monoFont,
//                       fontSize: 10.5,
//                       fontWeight: 700,
//                       whiteSpace: "nowrap",
//                     }}
//                   >
//                     {d.dateLabel}
//                   </td>
//                   <td
//                     style={{
//                       position: "sticky",
//                       left: 98,
//                       background: d.isOff ? "#F1F5F9" : T.surface,
//                       zIndex: 2,
//                       padding: "5px 4px",
//                       fontSize: 10.5,
//                       fontWeight: 600,
//                       borderLeft: `1px solid ${T.border}`,
//                       color: d.isOff ? T.textFaint : T.text,
//                     }}
//                   >
//                     {d.dayName}
//                   </td>

//                   {visibleClients.map((c) => {
//                     const cellVals = draft?.[d.iso]?.[c.name] || { reel: "", story: "", carousel: "" };
//                     return (
//                       <React.Fragment key={`${c.id}-${d.iso}`}>
//                         {["reel", "story", "carousel"].map((slot, sIdx) => {
//                           const meta = SLOT_META[slot];
//                           const val = cellVals[slot] || "";
//                           const opts = getOptionsForSlot(slot);

//                           return (
//                             <td
//                               key={slot}
//                               style={{
//                                 borderLeft: sIdx === 0 ? `2px solid ${T.border}` : `1px solid ${T.border}`,
//                                 padding: "3px 3px",
//                                 background: d.isOff ? "#F8FAFC" : "transparent",
//                               }}
//                             >
//                               <select
//                                 value={val}
//                                 onChange={(e) => handleCellChange(d.iso, c.name, slot, e.target.value)}
//                                 style={{
//                                   width: "100%",
//                                   boxSizing: "border-box",
//                                   border: `1px solid ${val ? meta.border : "#E2E8F0"}`,
//                                   borderRadius: 5,
//                                   padding: "3px 2px",
//                                   fontSize: 10,
//                                   fontWeight: val ? 700 : 600,
//                                   textAlign: "center",
//                                   background: val ? meta.bg : "transparent",
//                                   color: val ? meta.color : T.textFaint,
//                                   cursor: "pointer",
//                                   outline: "none",
//                                 }}
//                               >
//                                 <option value="">{meta.short}</option>
//                                 {opts.map((opt) => (
//                                   <option key={opt} value={opt}>
//                                     {opt}
//                                   </option>
//                                 ))}
//                                 <option value="__ADD_MORE__">+ Add more...</option>
//                               </select>
//                             </td>
//                           );
//                         })}
//                       </React.Fragment>
//                     );
//                   })}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>
//     </div>
//   );
// }