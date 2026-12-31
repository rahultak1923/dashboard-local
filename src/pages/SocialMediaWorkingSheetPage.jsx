import React, { useState, useEffect, useCallback, useMemo } from "react";
import { RefreshCw, Search, CalendarDays, FileSpreadsheet } from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";

const GOOGLE_SHEET_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxJgpyowXyYW_V4txwKijuc3PM2BJoEHQYnnMwvsEYt4K81oEkyWbCQ1WcMhrw2U0xB7A/exec";

export default function WorkingSheetViewPage({ searchQuery = "" }) {
  const [availableSheets, setAvailableSheets] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState("January 2027");
  const [rows, setRows] = useState([]); // 2D array from Google Sheet
  const [backgrounds, setBackgrounds] = useState([]); // 2D color array
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [localSearch, setLocalSearch] = useState("");

  const fetchSheetList = useCallback(async () => {
    try {
      const res = await fetch(GOOGLE_SHEET_SCRIPT_URL);
      const data = await res.json();
      if (data?.ok && Array.isArray(data.sheets) && data.sheets.length) {
        setAvailableSheets(data.sheets);
        setSelectedSheet((prev) => (data.sheets.includes(prev) ? prev : data.sheets[0]));
      }
    } catch {
      // ignore initial list error
    }
  }, []);

  const fetchSheetData = useCallback(async (sheetName) => {
    if (!sheetName) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const url = `${GOOGLE_SHEET_SCRIPT_URL}?sheet=${encodeURIComponent(sheetName)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!data?.ok) {
        setRows([]);
        setBackgrounds([]);
        setErrorMsg(data?.error || `Sheet "${sheetName}" nahi mili.`);
        return;
      }

      if (Array.isArray(data.sheets) && data.sheets.length) {
        setAvailableSheets(data.sheets);
      }
      setRows(Array.isArray(data.values) ? data.values : []);
      setBackgrounds(Array.isArray(data.backgrounds) ? data.backgrounds : []);
    } catch (err) {
      setErrorMsg("Google Sheet se data load nahi ho paya. Apps Script deployment ('Anyone') check karein.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSheetList();
  }, [fetchSheetList]);

  useEffect(() => {
    fetchSheetData(selectedSheet);
  }, [selectedSheet, fetchSheetData]);

  // Listen if user saves a new sheet from CreateWorkingSheetPage
  useEffect(() => {
    const onSheetUpdated = () => {
      setTimeout(() => fetchSheetData(selectedSheet), 1200);
    };
    window.addEventListener("dw_working_sheets_updated", onSheetUpdated);
    return () => window.removeEventListener("dw_working_sheets_updated", onSheetUpdated);
  }, [selectedSheet, fetchSheetData]);

  const headerRow1 = rows[0] || [];
  const headerRow2 = rows[1] || [];
  const bodyRows = rows.slice(2);
  const bodyBgs = backgrounds.slice(2);

  // Build client groups from headerRow1 (3 columns per client starting at col index 2)
  const clientGroups = useMemo(() => {
    const groups = [];
    for (let col = 2; col < headerRow1.length; col += 3) {
      const title = String(headerRow1[col] || "").trim() || `Client ${(col - 2) / 3 + 1}`;
      groups.push({ title, startCol: col });
    }
    return groups;
  }, [headerRow1]);

  const query = `${searchQuery} ${localSearch}`.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    if (!query) return clientGroups;
    return clientGroups.filter((g) => g.title.toLowerCase().includes(query));
  }, [clientGroups, query]);

  const getChipStyle = (val) => {
    const low = String(val || "").toLowerCase();
    if (low.includes("reel")) return { bg: "#E0F2FE", color: "#0369A1", border: "#BAE6FD" };
    if (low.includes("story")) return { bg: "#F3E8FF", color: "#7E22CE", border: "#E9D5FF" };
    if (low.includes("carousel")) return { bg: "#DCFCE7", color: "#15803D", border: "#BBF7D0" };
    if (low === "new") return { bg: "#BBF7D0", color: "#15803D", border: "#86EFAC" };
    if (low === "end") return { bg: "#FECACA", color: "#B91C1C", border: "#FCA5A5" };
    return null;
  };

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
          title="Working Sheet (Live Google Sheet)"
          subtitle="Seedha Google Sheet se sync — jo sheet wahan saved hai wahi yahan dikhegi"
        />

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "5px 9px" }}>
            <CalendarDays size={14} color={T.primary} />
            <select
              value={selectedSheet}
              onChange={(e) => setSelectedSheet(e.target.value)}
              style={{ border: "none", outline: "none", background: "transparent", fontSize: 12.5, fontWeight: 700, color: T.text, cursor: "pointer" }}
            >
              {availableSheets.length > 0 ? (
                availableSheets.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))
              ) : (
                <>
                  <option value="January 2027">January 2027</option>
                  <option value="February 2027">February 2027</option>
                </>
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchSheetData(selectedSheet)}
            style={{
              ...primaryBtn,
              padding: "6px 12px",
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <RefreshCw size={13} /> {loading ? "Loading..." : "Refresh"}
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
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 7, padding: "4px 8px" }}>
          <Search size={12} color={T.textFaint} />
          <input
            type="text"
            placeholder="Filter client column..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            style={{ border: "none", outline: "none", background: "transparent", fontSize: 11.5, width: 160 }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10.5, fontFamily: monoFont, color: T.textSoft }}>
          <FileSpreadsheet size={13} color={T.good} />
          Tab: <b>{selectedSheet}</b> • {bodyRows.length} days • {visibleGroups.length} clients
        </div>
      </div>

      {/* Sheet Data Table */}
      <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden", width: "100%" })}>
        {errorMsg ? (
          <div style={{ padding: 36, textAlign: "center", color: "#B91C1C", fontSize: 13 }}>
            {errorMsg}
          </div>
        ) : loading && rows.length === 0 ? (
          <div style={{ padding: 36, textAlign: "center", color: T.textSoft, fontSize: 13 }}>
            Google Sheet se data load ho raha hai...
          </div>
        ) : bodyRows.length === 0 ? (
          <div style={{ padding: 36, textAlign: "center", color: T.textFaint, fontSize: 13 }}>
            Is sheet tab me abhi koi data nahi hai.
          </div>
        ) : (
          <div style={{ overflowX: "auto", overflowY: "auto", maxHeight: "calc(100vh - 195px)", width: "100%" }}>
            <table style={{ width: "100%", minWidth: 150 + visibleGroups.length * 216, tableLayout: "fixed", borderCollapse: "collapse" }}>
              <colgroup>
                <col style={{ width: 100 }} />
                <col style={{ width: 50 }} />
                {visibleGroups.map((g) => (
                  <React.Fragment key={`${g.startCol}-col`}>
                    <col style={{ width: 70 }} />
                    <col style={{ width: 70 }} />
                    <col style={{ width: 76 }} />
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
                    {headerRow1[0] || "Date"}
                  </th>
                  <th
                    rowSpan={2}
                    style={{
                      position: "sticky",
                      left: 100,
                      background: "#0F294A",
                      zIndex: 6,
                      padding: "7px 4px",
                      textAlign: "left",
                      fontSize: 11,
                      borderLeft: "1px solid rgba(255,255,255,0.12)",
                      borderBottom: "1px solid rgba(255,255,255,0.2)",
                    }}
                  >
                    {headerRow1[1] || "Day"}
                  </th>
                  {visibleGroups.map((g) => (
                    <th
                      key={g.startCol}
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
                      {g.title}
                    </th>
                  ))}
                </tr>

                <tr style={{ background: "#163A66", color: "#fff", position: "sticky", top: 32, zIndex: 4 }}>
                  {visibleGroups.map((g) => (
                    <React.Fragment key={`${g.startCol}-sub`}>
                      <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "2px solid rgba(255,255,255,0.22)" }}>
                        {headerRow2[g.startCol] || "R"}
                      </th>
                      <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>
                        {headerRow2[g.startCol + 1] || "S"}
                      </th>
                      <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>
                        {headerRow2[g.startCol + 2] || "C"}
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>

              <tbody>
                {bodyRows.map((row, rIdx) => {
                  const bgRow = bodyBgs[rIdx] || [];
                  const dateVal = row[0] || "";
                  const dayVal = row[1] || "";
                  const isSun = String(dayVal).toLowerCase().startsWith("sun");

                  return (
                    <tr
                      key={`${dateVal}-${rIdx}`}
                      style={{
                        borderBottom: `1px solid ${T.border}`,
                        background: isSun ? "#F8FAFC" : T.surface,
                      }}
                    >
                      <td
                        style={{
                          position: "sticky",
                          left: 0,
                          background: bgRow[0] || (isSun ? "#F1F5F9" : T.surface),
                          zIndex: 2,
                          padding: "5px 8px",
                          fontFamily: monoFont,
                          fontSize: 10.5,
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {dateVal}
                      </td>
                      <td
                        style={{
                          position: "sticky",
                          left: 100,
                          background: bgRow[1] || (isSun ? "#F1F5F9" : T.surface),
                          zIndex: 2,
                          padding: "5px 4px",
                          fontSize: 10.5,
                          fontWeight: 600,
                          borderLeft: `1px solid ${T.border}`,
                          color: isSun ? T.textFaint : T.text,
                        }}
                      >
                        {dayVal}
                      </td>

                      {visibleGroups.map((g) =>
                        [0, 1, 2].map((offset) => {
                          const colIdx = g.startCol + offset;
                          const val = String(row[colIdx] || "").trim();
                          const cellBg = bgRow[colIdx] || "transparent";
                          const chip = getChipStyle(val);

                          return (
                            <td
                              key={colIdx}
                              style={{
                                borderLeft: offset === 0 ? `2px solid ${T.border}` : `1px solid ${T.border}`,
                                padding: "4px 2px",
                                textAlign: "center",
                                background: cellBg,
                                fontSize: 10,
                                fontFamily: monoFont,
                                color: T.textFaint,
                              }}
                            >
                              {!val || val === "-" ? (
                                "-"
                              ) : chip ? (
                                <span
                                  style={{
                                    display: "inline-block",
                                    padding: "2px 6px",
                                    borderRadius: 5,
                                    background: chip.bg,
                                    color: chip.color,
                                    border: `1px solid ${chip.border}`,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {val}
                                </span>
                              ) : (
                                <span style={{ color: T.text, fontWeight: 600 }}>{val}</span>
                              )}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// import React, { useState, useMemo, useCallback, useEffect } from "react";
// import {
//   Search,
//   ChevronLeft,
//   ChevronRight,
//   CalendarDays,
//   Plus,
//   CheckCircle2,
//   Sparkles,
// } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
// import { apiRequest } from "../api";
// import { loadSavedTasks, saveTasksToStorage, getLocalDateStr } from "./TaskManagerPage";

// const MASTER_STORAGE_KEY = "contentpulse_clients";
// const PLANNER_STORAGE_KEY = "dw_client_content_charts_v1";

// const DEFAULT_CLIENTS = [
//   { id: "bansal", name: "Bansal", billingDay: 1, reel: 10, story: 8, carousel: 8 },
//   { id: "ramakant", name: "Ramakant", billingDay: 5, reel: 5, story: 5, carousel: 5 },
//   { id: "mittal", name: "Mittal", billingDay: 10, reel: 10, story: 8, carousel: 8 },
//   { id: "nanuwala", name: "Nanuwala", billingDay: 10, reel: 10, story: 8, carousel: 8 },
//   { id: "taazafal", name: "Taaza Fal", billingDay: 10, reel: 8, story: 7, carousel: 7 },
//   { id: "rajapark", name: "Raja Park", billingDay: 1, reel: 8, story: 7, carousel: 7 },
//   { id: "archana", name: "Archana Hospital", billingDay: 15, reel: 8, story: 7, carousel: 7 },
//   { id: "nikki", name: "Nikki's Pride", billingDay: 1, reel: 8, story: 7, carousel: 7 },
//   { id: "mgc", name: "MGC Kart", billingDay: 1, reel: 8, story: 7, carousel: 7 },
//   { id: "induli", name: "Induli", billingDay: 1, reel: 8, story: 7, carousel: 7 },
//   { id: "jinee", name: "Jinee", billingDay: 1, reel: 8, story: 7, carousel: 7 },
//   { id: "hayat", name: "Hayat", billingDay: 20, reel: 8, story: 7, carousel: 7 },
//   { id: "pietra", name: "Pietra", billingDay: 1, reel: 8, story: 7, carousel: 7 },
//   { id: "brothers-khatu", name: "Brothers Khatu", billingDay: 22, reel: 6, story: 7, carousel: 7 },
//   { id: "brothers-mahua", name: "Brothers Mahua", billingDay: 22, reel: 6, story: 7, carousel: 7 },
//   { id: "brothers-kukas", name: "Brothers Kukas", billingDay: 22, reel: 6, story: 7, carousel: 7 },
//   { id: "archerior", name: "Archerior", billingDay: 1, reel: 8, story: 7, carousel: 7 },
// ];

// const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// const MONTH_NAMES = [
//   "January", "February", "March", "April", "May", "June",
//   "July", "August", "September", "October", "November", "December",
// ];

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
//           reel: Math.max(0, Number(c.reel ?? c.reels) || 0),
//           story: Math.max(0, Number(c.story ?? c.stories) || 0),
//           carousel: Math.max(0, Number(c.carousel ?? c.carousels) || 0),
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
//           reel: Math.max(0, Number(c.reels ?? c.reel) || 0),
//           story: Math.max(0, Number(c.stories ?? c.story) || 0),
//           carousel: Math.max(0, Number(c.carousels ?? c.carousel) || 0),
//         }));
//       }
//     }
//     return DEFAULT_CLIENTS;
//   } catch {
//     return DEFAULT_CLIENTS;
//   }
// };

// const getCycleEndDay = (billingDay, totalDays) => {
//   const safeStart = Math.min(totalDays, Math.max(1, Number(billingDay) || 1));
//   return safeStart === 1 ? totalDays : safeStart - 1;
// };

// const getCycleDayOffset = (billingDay, year, month, day) => {
//   const current = new Date(year, month, day);
//   const start =
//     day >= billingDay
//       ? new Date(year, month, billingDay)
//       : new Date(year, month - 1, billingDay);
//   return Math.max(0, Math.floor((current - start) / (1000 * 60 * 60 * 24)));
// };

// const getDayCellValues = (client, year, month, day, weekday, totalDays) => {
//   const endDay = getCycleEndDay(client.billingDay, totalDays);
//   const isEndDay = day === endDay;
//   const isNewDay = day === client.billingDay;

//   if (weekday === 0) {
//     return { isOff: true, isNewDay, isEndDay, reel: "", story: "", carousel: "" };
//   }

//   const offset = getCycleDayOffset(client.billingDay, year, month, day);

//   // PDF pattern: Mon/Thu -> Reel, Wed/Sat -> Story, Tue/Fri -> Carousel
//   let reel = "";
//   let story = "";
//   let carousel = "";

//   if ((weekday === 1 || weekday === 4) && client.reel > 0) {
//     reel = `Reel ${(offset % client.reel) + 1}`;
//   }
//   if ((weekday === 3 || weekday === 6) && client.story > 0) {
//     story = `Story ${(offset % client.story) + 1}`;
//   }
//   if ((weekday === 2 || weekday === 5) && client.carousel > 0) {
//     carousel = `Carousel ${(offset % client.carousel) + 1}`;
//   }

//   return { isOff: false, isNewDay, isEndDay, reel, story, carousel };
// };

// const CELL_STYLES = {
//   reel: { bg: "#E0F2FE", color: "#0369A1", border: "#BAE6FD" },
//   story: { bg: "#F3E8FF", color: "#7E22CE", border: "#E9D5FF" },
//   carousel: { bg: "#DCFCE7", color: "#15803D", border: "#BBF7D0" },
// };

// export default function SocialMediaWorkingSheetPage({ currentUser, searchQuery = "" }) {
//   // Default to January 2027 (matching the sheet) or current month
//   const [year, setYear] = useState(2027);
//   const [month, setMonth] = useState(0); // 0 = Jan

//   const [clients, setClients] = useState(loadClients);
//   const [tasks, setTasks] = useState(loadSavedTasks);
//   const [clientFilter, setClientFilter] = useState("ALL");
//   const [localSearch, setLocalSearch] = useState("");
//   const [busyKey, setBusyKey] = useState("");

//   useEffect(() => {
//     const syncStorage = () => {
//       setClients(loadClients());
//       setTasks(loadSavedTasks());
//     };
//     window.addEventListener("storage", syncStorage);
//     window.addEventListener("dw_tasks_updated", syncStorage);
//     return () => {
//       window.removeEventListener("storage", syncStorage);
//       window.removeEventListener("dw_tasks_updated", syncStorage);
//     };
//   }, []);

//   const actorName = currentUser?.name || currentUser?.email || "Admin";
//   const actorEmail = (currentUser?.email || "").toLowerCase();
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
//     const todayStr = getLocalDateStr(0);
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
//         isToday: iso === todayStr,
//       };
//     });
//   }, [year, month, totalDays]);

//   const changeMonth = (delta) => {
//     const dt = new Date(year, month + delta, 1);
//     setYear(dt.getFullYear());
//     setMonth(dt.getMonth());
//   };

//   const isAssigned = useCallback(
//     (clientName, iso, label) => {
//       if (!label) return false;
//       const targetTitle = `${label} — ${clientName}`.toLowerCase();
//       return tasks.some(
//         (t) =>
//           String(t.title || "").toLowerCase() === targetTitle &&
//           (t.dueDate || t.createdDate || "") === iso
//       );
//     },
//     [tasks]
//   );

//   const handleAssign = useCallback(
//     async (client, iso, label) => {
//       if (!label) return;
//       const key = `${client.id}-${iso}-${label}`;
//       setBusyKey(key);

//       const payload = {
//         clientName: client.name,
//         title: `${label} — ${client.name}`,
//         description: `From Social Media Working Sheet (${iso}).`,
//         priority: "Medium",
//         dueDate: iso,
//         createdDate: getLocalDateStr(0),
//         status: "assigned",
//         postingStage: "assigned",
//         assignedToName: actorName,
//         assignedToEmail: actorEmail,
//         createdByName: actorName,
//         createdByEmail: actorEmail,
//       };

//       try {
//         const res = await apiRequest("/tasks", "POST", payload).catch(() => null);
//         const created = res?.task || { ...payload, id: `TSK-${Date.now().toString().slice(-6)}` };
//         setTasks((prev) => {
//           const next = [created, ...prev];
//           saveTasksToStorage(next);
//           return next;
//         });
//       } finally {
//         setBusyKey("");
//       }
//     },
//     [actorName, actorEmail]
//   );

//   const renderSlotCell = (client, dayObj, type, label, isNewDay, isEndDay) => {
//     const bg = isNewDay ? "#DCFCE7" : isEndDay ? "#FEE2E2" : dayObj.isOff ? "#F8FAFC" : "transparent";

//     if (!label) {
//       return (
//         <td
//           style={{
//             borderLeft: `1px solid ${T.border}`,
//             padding: "6px 6px",
//             textAlign: "center",
//             background: bg,
//             color: isNewDay ? "#15803D" : isEndDay ? "#B91C1C" : T.textFaint,
//             fontSize: 10.5,
//             fontFamily: monoFont,
//           }}
//         >
//           {isNewDay && type === "story" ? "NEW" : isEndDay && type === "story" ? "END" : "-"}
//         </td>
//       );
//     }

//     const done = isAssigned(client.name, dayObj.iso, label);
//     const st = CELL_STYLES[type];
//     const btnKey = `${client.id}-${dayObj.iso}-${label}`;

//     return (
//       <td
//         style={{
//           borderLeft: `1px solid ${T.border}`,
//           padding: "5px 6px",
//           textAlign: "center",
//           background: bg,
//         }}
//       >
//         <button
//           type="button"
//           disabled={done || busyKey === btnKey}
//           onClick={() => handleAssign(client, dayObj.iso, label)}
//           style={{
//             border: `1px solid ${done ? T.good : st.border}`,
//             background: done ? T.goodSoft : st.bg,
//             color: done ? T.good : st.color,
//             borderRadius: 6,
//             padding: "3px 7px",
//             fontSize: 10.5,
//             fontWeight: 700,
//             cursor: done ? "default" : "pointer",
//             display: "inline-flex",
//             alignItems: "center",
//             gap: 3,
//             whiteSpace: "nowrap",
//           }}
//         >
//           {done ? <CheckCircle2 size={11} /> : type === "story" ? <Sparkles size={10} /> : <Plus size={10} />}
//           {label}
//         </button>
//       </td>
//     );
//   };

//   return (
//     <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
//       <div
//         style={{
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           marginBottom: 14,
//           flexWrap: "wrap",
//           gap: 10,
//         }}
//       >
//         <PageHeader
//           title="Social Media Working Sheet"
//           subtitle="Har client ke 3 alag columns (Reel • Story • Carousel) — click karke direct task assign karein"
//         />

//         <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//           <button
//             type="button"
//             onClick={() => changeMonth(-1)}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "8px 10px" }}
//           >
//             <ChevronLeft size={15} />
//           </button>
//           <span
//             style={{
//               fontFamily: displayFont,
//               fontWeight: 700,
//               fontSize: 14,
//               minWidth: 140,
//               textAlign: "center",
//               display: "inline-flex",
//               alignItems: "center",
//               justifyContent: "center",
//               gap: 6,
//             }}
//           >
//             <CalendarDays size={15} color={T.primary} />
//             {MONTH_NAMES[month]} {year}
//           </span>
//           <button
//             type="button"
//             onClick={() => changeMonth(1)}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "8px 10px" }}
//           >
//             <ChevronRight size={15} />
//           </button>
//         </div>
//       </div>

//       {/* Filters & Legend */}
//       <div
//         style={cardStyle({
//           padding: "11px 14px",
//           marginBottom: 14,
//           border: `1px solid ${T.border}`,
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           flexWrap: "wrap",
//           gap: 10,
//         })}
//       >
//         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
//           <select
//             value={clientFilter}
//             onChange={(e) => setClientFilter(e.target.value)}
//             style={{ padding: "6px 10px", borderRadius: 8, border: `1px solid ${T.border}`, background: T.bg, fontSize: 12, fontWeight: 600 }}
//           >
//             <option value="ALL">All Clients ({clients.length})</option>
//             {clients.map((c) => (
//               <option key={c.id} value={c.name}>{c.name}</option>
//             ))}
//           </select>

//           <div style={{ display: "flex", alignItems: "center", gap: 6, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 8, padding: "5px 10px" }}>
//             <Search size={13} color={T.textFaint} />
//             <input
//               type="text"
//               placeholder="Search client..."
//               value={localSearch}
//               onChange={(e) => setLocalSearch(e.target.value)}
//               style={{ border: "none", outline: "none", background: "transparent", fontSize: 12, width: 150 }}
//             />
//           </div>
//         </div>

//         <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontFamily: monoFont, flexWrap: "wrap" }}>
//           <span style={{ padding: "2px 8px", borderRadius: 6, background: CELL_STYLES.reel.bg, color: CELL_STYLES.reel.color }}>Reel</span>
//           <span style={{ padding: "2px 8px", borderRadius: 6, background: CELL_STYLES.story.bg, color: CELL_STYLES.story.color }}>Story</span>
//           <span style={{ padding: "2px 8px", borderRadius: 6, background: CELL_STYLES.carousel.bg, color: CELL_STYLES.carousel.color }}>Carousel</span>
//           <span style={{ padding: "2px 8px", borderRadius: 6, background: "#FEE2E2", color: "#B91C1C" }}>End Day</span>
//           <span style={{ padding: "2px 8px", borderRadius: 6, background: "#DCFCE7", color: "#15803D" }}>New Cycle</span>
//         </div>
//       </div>

//       {/* Grouped Matrix Table */}
//       <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, overflow: "hidden" })}>
//         <div style={{ overflowX: "auto", maxHeight: "74vh" }}>
//           <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1400 }}>
//             <thead>
//               {/* Row 1: Client Names spanning 3 columns */}
//               <tr style={{ background: "#0F294A", color: "#fff", position: "sticky", top: 0, zIndex: 4 }}>
//                 <th
//                   rowSpan={2}
//                   style={{
//                     position: "sticky",
//                     left: 0,
//                     background: "#0F294A",
//                     zIndex: 6,
//                     padding: "10px 12px",
//                     textAlign: "left",
//                     fontSize: 12,
//                     minWidth: 115,
//                     borderBottom: "1px solid rgba(255,255,255,0.2)",
//                   }}
//                 >
//                   Date
//                 </th>
//                 <th
//                   rowSpan={2}
//                   style={{
//                     position: "sticky",
//                     left: 115,
//                     background: "#0F294A",
//                     zIndex: 6,
//                     padding: "10px 8px",
//                     textAlign: "left",
//                     fontSize: 12,
//                     minWidth: 55,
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
//                       padding: "8px 10px",
//                       textAlign: "center",
//                       fontSize: 12,
//                       fontWeight: 700,
//                       borderLeft: "2px solid rgba(255,255,255,0.22)",
//                       borderBottom: "1px solid rgba(255,255,255,0.15)",
//                     }}
//                   >
//                     {c.name}
//                     <span style={{ display: "block", fontSize: 9.5, fontWeight: 500, opacity: 0.78 }}>
//                       Billing: {c.billingDay}th
//                     </span>
//                   </th>
//                 ))}
//               </tr>

//               {/* Row 2: Reel / Story / Carousel sub-headers */}
//               <tr style={{ background: "#163A66", color: "#fff", position: "sticky", top: 44, zIndex: 4 }}>
//                 {visibleClients.map((c) => (
//                   <React.Fragment key={`${c.id}-sub`}>
//                     <th style={{ padding: "6px 8px", fontSize: 10.5, borderLeft: "2px solid rgba(255,255,255,0.22)", minWidth: 74 }}>
//                       Reel
//                     </th>
//                     <th style={{ padding: "6px 8px", fontSize: 10.5, borderLeft: "1px solid rgba(255,255,255,0.1)", minWidth: 74 }}>
//                       Story
//                     </th>
//                     <th style={{ padding: "6px 8px", fontSize: 10.5, borderLeft: "1px solid rgba(255,255,255,0.1)", minWidth: 88 }}>
//                       Carousel
//                     </th>
//                   </React.Fragment>
//                 ))}
//               </tr>
//             </thead>

//             <tbody>
//               {monthDays.map((d) => (
//                 <tr
//                   key={d.iso}
//                   style={{
//                     background: d.isToday ? "#EFF6FF" : d.isOff ? "#F8FAFC" : T.surface,
//                     borderBottom: `1px solid ${T.border}`,
//                   }}
//                 >
//                   <td
//                     style={{
//                       position: "sticky",
//                       left: 0,
//                       background: d.isToday ? "#DBEAFE" : d.isOff ? "#F1F5F9" : T.surface,
//                       zIndex: 2,
//                       padding: "8px 12px",
//                       fontFamily: monoFont,
//                       fontSize: 11,
//                       fontWeight: 700,
//                       whiteSpace: "nowrap",
//                     }}
//                   >
//                     {d.dateLabel}
//                   </td>
//                   <td
//                     style={{
//                       position: "sticky",
//                       left: 115,
//                       background: d.isToday ? "#DBEAFE" : d.isOff ? "#F1F5F9" : T.surface,
//                       zIndex: 2,
//                       padding: "8px 8px",
//                       fontSize: 11,
//                       fontWeight: 600,
//                       borderLeft: `1px solid ${T.border}`,
//                       color: d.isOff ? T.textFaint : T.text,
//                     }}
//                   >
//                     {d.dayName}
//                   </td>

//                   {visibleClients.map((c) => {
//                     const vals = getDayCellValues(c, year, month, d.day, d.weekday, totalDays);
//                     return (
//                       <React.Fragment key={`${c.id}-${d.iso}`}>
//                         {renderSlotCell(c, d, "reel", vals.reel, vals.isNewDay, vals.isEndDay)}
//                         {renderSlotCell(c, d, "story", vals.story, vals.isNewDay, vals.isEndDay)}
//                         {renderSlotCell(c, d, "carousel", vals.carousel, vals.isNewDay, vals.isEndDay)}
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