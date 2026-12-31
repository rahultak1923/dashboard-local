import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Calendar, Search, RefreshCw, ChevronLeft, ChevronRight, Building2 } from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
import { apiRequest } from "../api";
import { loadSavedTasks, saveTasksToStorage, fetchTasksFromApi, getTaskId } from "./TaskManagerPage";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MASTER_STORAGE_KEY = "contentpulse_clients";
const PLANNER_STORAGE_KEY = "dw_client_content_charts_v1";

const toIsoDate = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getMondayOfWeek = (baseDate = new Date(), weekOffset = 0) => {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMon + weekOffset * 7);
  return d;
};

const isSmoOrVideoEditor = (emp) => {
  const text = `${emp?.department || ""} ${emp?.designation || ""} ${emp?.role || ""}`.toLowerCase();
  return (
    text.includes("smo") ||
    text.includes("social") ||
    text.includes("video") ||
    text.includes("editor")
  );
};

const getRoleTag = (emp) => {
  const text = `${emp?.department || ""} ${emp?.designation || ""} ${emp?.role || ""}`.toLowerCase();
  if (text.includes("video") || text.includes("editor")) return "Video Editor";
  if (text.includes("smo") || text.includes("social")) return "SMO";
  return emp?.department || emp?.role || "Team";
};

const loadClientBillingMap = () => {
  const map = new Map();
  const addItems = (raw) => {
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      parsed.forEach((c) => {
        const name = String(c?.name || "").trim().toLowerCase();
        const billingDay = Math.min(31, Math.max(1, Number(c?.billingDay ?? c?.startDay) || 0));
        if (name && billingDay > 0) {
          map.set(name, billingDay);
        }
      });
    } catch {
      // ignore storage errors
    }
  };

  addItems(localStorage.getItem(PLANNER_STORAGE_KEY));
  addItems(localStorage.getItem(MASTER_STORAGE_KEY));
  return map;
};

const getBillingStatusForDate = (clientName, dateIso, billingMap) => {
  if (!clientName || !dateIso) return null;
  const cleanName = String(clientName).trim().toLowerCase();
  let billingDay = billingMap.get(cleanName);

  // Partial name fallback (e.g. "Bansal" vs "DR.Rajendra Bansal")
  if (!billingDay) {
    for (const [key, dayVal] of billingMap.entries()) {
      if (cleanName.includes(key) || key.includes(cleanName)) {
        billingDay = dayVal;
        break;
      }
    }
  }
  if (!billingDay) return null;

  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return null;

  const totalDays = new Date(y, m, 0).getDate();
  const safeStart = Math.min(totalDays, Math.max(1, billingDay));
  const endDay = safeStart === 1 ? totalDays : safeStart - 1;

  if (d === endDay) return "end";      // Cycle End Day -> Light Red
  if (d === safeStart) return "next";  // Next Day / New Cycle Start -> Light Green
  return null;
};

export default function WeeklyTaskCalendarPage({ currentUser, searchQuery = "" }) {
  const [tasks, setTasks] = useState(loadSavedTasks);
  const [employees, setEmployees] = useState([]);
  const [billingMap, setBillingMap] = useState(loadClientBillingMap);
  const [loading, setLoading] = useState(false);

  const [weekOffset, setWeekOffset] = useState(0);
  const [localSearch, setLocalSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL"); // ALL | SMO | Video Editor

  const syncAll = useCallback(async () => {
    try {
      setLoading(true);
      const [taskList, empData] = await Promise.all([
        fetchTasksFromApi().catch(() => loadSavedTasks()),
        apiRequest("/employees").catch(() => []),
      ]);
      setTasks(taskList);
      saveTasksToStorage(taskList);
      setEmployees(Array.isArray(empData) ? empData : []);
      setBillingMap(loadClientBillingMap());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncAll();
  }, [syncAll]);

  useEffect(() => {
    const onTasksUpdated = () => setTasks(loadSavedTasks());
    const onStorageUpdated = () => {
      setTasks(loadSavedTasks());
      setBillingMap(loadClientBillingMap());
    };
    window.addEventListener("storage", onStorageUpdated);
    window.addEventListener("dw_tasks_updated", onTasksUpdated);
    return () => {
      window.removeEventListener("storage", onStorageUpdated);
      window.removeEventListener("dw_tasks_updated", onTasksUpdated);
    };
  }, []);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(new Date(), weekOffset);
    return DAY_LABELS.map((label, idx) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + idx);
      return { label, iso: toIsoDate(dt) };
    });
  }, [weekOffset]);

  const weekIsoSet = useMemo(() => new Set(weekDays.map((d) => d.iso)), [weekDays]);

  const combinedQuery = `${searchQuery} ${localSearch}`.trim().toLowerCase();

  const clientOptions = useMemo(() => {
    const set = new Set();
    tasks.forEach((t) => {
      if (t.clientName && String(t.clientName).trim()) set.add(String(t.clientName).trim());
    });
    return Array.from(set);
  }, [tasks]);

  // Build SMO & Video Editor employee rows (plus any assignee from tasks if employees API is empty)
  const employeeRows = useMemo(() => {
    const map = new Map();

    employees.filter(isSmoOrVideoEditor).forEach((emp) => {
      const key = String(emp.email || emp.name || emp._id || "").trim().toLowerCase();
      if (!key) return;
      map.set(key, {
        key,
        name: emp.name || emp.email,
        email: String(emp.email || "").toLowerCase(),
        roleTag: getRoleTag(emp),
      });
    });

    if (map.size === 0) {
      tasks.forEach((t) => {
        const name = String(t.assignedToName || "").trim();
        if (!name) return;
        const key = String(t.assignedToEmail || name).trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            key,
            name,
            email: String(t.assignedToEmail || "").toLowerCase(),
            roleTag: t.assignedToRole || "Team",
          });
        }
      });
    }

    return Array.from(map.values()).filter((emp) => {
      if (roleFilter === "ALL") return true;
      return emp.roleTag.toLowerCase().includes(roleFilter.toLowerCase());
    });
  }, [employees, tasks, roleFilter]);

  // Group tasks by employeeKey -> dateIso -> tasks[]
  const taskMatrix = useMemo(() => {
    const matrix = new Map();

    tasks.forEach((t) => {
      const dateIso = t.dueDate || t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
      if (!weekIsoSet.has(dateIso)) return;

      if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) return;

      const empKey = String(t.assignedToEmail || t.assignedToName || "").trim().toLowerCase();
      if (!empKey) return;

      const matchesSearch =
        !combinedQuery ||
        String(t.title || "").toLowerCase().includes(combinedQuery) ||
        String(t.clientName || "").toLowerCase().includes(combinedQuery) ||
        String(t.assignedToName || "").toLowerCase().includes(combinedQuery) ||
        String(t.description || "").toLowerCase().includes(combinedQuery) ||
        dateIso.includes(combinedQuery);

      if (!matchesSearch) return;

      if (!matrix.has(empKey)) matrix.set(empKey, new Map());
      const byDate = matrix.get(empKey);
      if (!byDate.has(dateIso)) byDate.set(dateIso, []);
      byDate.get(dateIso).push(t);
    });

    return matrix;
  }, [tasks, weekIsoSet, clientFilter, combinedQuery]);

  const visibleEmployees = useMemo(() => {
    if (!combinedQuery) return employeeRows;
    return employeeRows.filter((emp) => {
      const nameMatch =
        emp.name.toLowerCase().includes(combinedQuery) ||
        emp.roleTag.toLowerCase().includes(combinedQuery);
      const byDate = taskMatrix.get(emp.key);
      const hasTaskMatch = byDate && Array.from(byDate.values()).some((arr) => arr.length > 0);
      return nameMatch || hasTaskMatch;
    });
  }, [employeeRows, taskMatrix, combinedQuery]);

  return (
    <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 18,
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <PageHeader
          title="Weekly Task Calendar (Mon – Sat)"
          subtitle={`SMO & Video Editor schedule — ${weekDays[0]?.iso} to ${weekDays[5]?.iso} (User: ${currentUser?.name || "Portal"})`}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "8px 10px" }}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            style={{ ...primaryBtn, background: weekOffset === 0 ? T.primary : T.surface, color: weekOffset === 0 ? "#fff" : T.text, border: `1px solid ${T.border}` }}
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "8px 10px" }}
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onClick={syncAll}
            style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <RefreshCw size={14} /> {loading ? "Syncing..." : "Sync"}
          </button>
        </div>
      </div>

      {/* Filters + Legend + Search */}
      <div
        style={cardStyle({
          padding: "12px 16px",
          marginBottom: 16,
          border: `1px solid ${T.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        })}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {["ALL", "SMO", "Video Editor"].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                border: `1px solid ${roleFilter === role ? T.primary : T.border}`,
                background: roleFilter === role ? T.primary : T.bg,
                color: roleFilter === role ? "#fff" : T.textSoft,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {role === "ALL" ? "All (SMO + Video)" : role}
            </button>
          ))}

          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: 8,
              border: `1px solid ${T.border}`,
              background: T.bg,
              color: T.text,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <option value="ALL">All Clients</option>
            {clientOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <span
            style={{
              fontFamily: monoFont,
              fontSize: 10.5,
              fontWeight: 700,
              padding: "4px 8px",
              borderRadius: 6,
              background: "#FEE2E2",
              color: "#B91C1C",
              border: "1px solid #FECACA",
            }}
          >
            End Day
          </span>
          <span
            style={{
              fontFamily: monoFont,
              fontSize: 10.5,
              fontWeight: 700,
              padding: "4px 8px",
              borderRadius: 6,
              background: "#DCFCE7",
              color: "#15803D",
              border: "1px solid #BBF7D0",
            }}
          >
            Next Day (New Cycle)
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: T.bg,
            border: `1px solid ${T.border}`,
            borderRadius: 9,
            padding: "6px 11px",
            minWidth: 240,
          }}
        >
          <Search size={14} color={T.textFaint} />
          <input
            type="text"
            placeholder="Search task, client, employee..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            style={{ border: "none", outline: "none", background: "transparent", width: "100%", fontSize: 12.5, color: T.text }}
          />
        </div>
      </div>

      {/* Calendar Matrix Table */}
      <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, overflow: "hidden" })}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr style={{ background: T.bg, borderBottom: `1px solid ${T.border}` }}>
                <th
                  style={{
                    textAlign: "left",
                    padding: "12px 14px",
                    fontFamily: displayFont,
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: T.text,
                    width: 210,
                    position: "sticky",
                    left: 0,
                    background: T.bg,
                    zIndex: 2,
                    borderRight: `1px solid ${T.border}`,
                  }}
                >
                  Employee (SMO / Editor)
                </th>
                {weekDays.map((day) => (
                  <th
                    key={day.iso}
                    style={{
                      textAlign: "left",
                      padding: "12px 12px",
                      fontFamily: displayFont,
                      fontSize: 12,
                      fontWeight: 700,
                      color: T.text,
                      borderRight: `1px solid ${T.border}`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <Calendar size={13} color={T.primary} /> {day.label}
                    </div>
                    <div style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint, marginTop: 2 }}>
                      {day.iso}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 40, textAlign: "center", color: T.textFaint, fontSize: 13 }}>
                    Is filter/week ke liye koi SMO ya Video Editor record nahi mila.
                  </td>
                </tr>
              ) : (
                visibleEmployees.map((emp) => {
                  const byDate = taskMatrix.get(emp.key);
                  return (
                    <tr key={emp.key} style={{ borderBottom: `1px solid ${T.border}`, verticalAlign: "top" }}>
                      <td
                        style={{
                          padding: "12px 14px",
                          position: "sticky",
                          left: 0,
                          background: T.surface,
                          zIndex: 1,
                          borderRight: `1px solid ${T.border}`,
                        }}
                      >
                        <div style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 13.5, color: T.text }}>
                          {emp.name}
                        </div>
                        <span
                          style={{
                            display: "inline-block",
                            marginTop: 4,
                            fontFamily: monoFont,
                            fontSize: 10.5,
                            color: T.primary,
                            background: T.bg,
                            border: `1px solid ${T.border}`,
                            padding: "2px 8px",
                            borderRadius: 999,
                          }}
                        >
                          {emp.roleTag}
                        </span>
                      </td>

                      {weekDays.map((day) => {
                        const dayTasks = byDate?.get(day.iso) || [];
                        return (
                          <td
                            key={day.iso}
                            style={{
                              padding: 9,
                              borderRight: `1px solid ${T.border}`,
                              background: dayTasks.length ? T.surface : T.bg,
                              minWidth: 135,
                            }}
                          >
                            {dayTasks.length === 0 ? (
                              <div style={{ fontSize: 11, color: T.textFaint, textAlign: "center", padding: "10px 0" }}>
                                —
                              </div>
                            ) : (
                              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {dayTasks.map((task) => {
                                  const billingState = getBillingStatusForDate(
                                    task.clientName,
                                    day.iso,
                                    billingMap
                                  );

                                  const cardBg =
                                    billingState === "end"
                                      ? "#FEE2E2"
                                      : billingState === "next"
                                      ? "#DCFCE7"
                                      : T.bg;

                                  const cardBorder =
                                    billingState === "end"
                                      ? "#FCA5A5"
                                      : billingState === "next"
                                      ? "#86EFAC"
                                      : T.border;

                                  const leftAccent =
                                    billingState === "end"
                                      ? "#DC2626"
                                      : billingState === "next"
                                      ? "#16A34A"
                                      : task.status === "done"
                                      ? T.good
                                      : task.status === "ongoing"
                                      ? T.warn
                                      : T.primary;

                                  return (
                                    <div
                                      key={getTaskId(task)}
                                      style={{
                                        background: cardBg,
                                        border: `1px solid ${cardBorder}`,
                                        borderLeft: `3px solid ${leftAccent}`,
                                        borderRadius: 7,
                                        padding: "6px 8px",
                                      }}
                                    >
                                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                                        <div style={{ fontSize: 11.5, fontWeight: 700, color: T.text, lineHeight: 1.3 }}>
                                          {task.title}
                                        </div>
                                        {billingState && (
                                          <span
                                            style={{
                                              fontFamily: monoFont,
                                              fontSize: 9,
                                              fontWeight: 800,
                                              padding: "1px 5px",
                                              borderRadius: 4,
                                              background: billingState === "end" ? "#FECACA" : "#BBF7D0",
                                              color: billingState === "end" ? "#B91C1C" : "#15803D",
                                              flexShrink: 0,
                                            }}
                                          >
                                            {billingState === "end" ? "END" : "NEW"}
                                          </span>
                                        )}
                                      </div>
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: 4,
                                          marginTop: 3,
                                          fontSize: 10,
                                          color: T.textSoft,
                                        }}
                                      >
                                        <Building2 size={10} /> {task.clientName || "General"}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// import React, { useState, useEffect, useMemo, useCallback } from "react";
// import { Calendar, Search, RefreshCw, ChevronLeft, ChevronRight, Building2 } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
// import { apiRequest } from "../api";
// import { loadSavedTasks, saveTasksToStorage, fetchTasksFromApi, getTaskId } from "./TaskManagerPage";

// const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// const toIsoDate = (dateObj) => {
//   const y = dateObj.getFullYear();
//   const m = String(dateObj.getMonth() + 1).padStart(2, "0");
//   const d = String(dateObj.getDate()).padStart(2, "0");
//   return `${y}-${m}-${d}`;
// };

// const getMondayOfWeek = (baseDate = new Date(), weekOffset = 0) => {
//   const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
//   const day = d.getDay(); // 0=Sun, 1=Mon...
//   const diffToMon = day === 0 ? -6 : 1 - day;
//   d.setDate(d.getDate() + diffToMon + weekOffset * 7);
//   return d;
// };

// const isSmoOrVideoEditor = (emp) => {
//   const text = `${emp?.department || ""} ${emp?.designation || ""} ${emp?.role || ""}`.toLowerCase();
//   return (
//     text.includes("smo") ||
//     text.includes("social") ||
//     text.includes("video") ||
//     text.includes("editor")
//   );
// };

// const getRoleTag = (emp) => {
//   const text = `${emp?.department || ""} ${emp?.designation || ""} ${emp?.role || ""}`.toLowerCase();
//   if (text.includes("video") || text.includes("editor")) return "Video Editor";
//   if (text.includes("smo") || text.includes("social")) return "SMO";
//   return emp?.department || emp?.role || "Team";
// };

// export default function WeeklyTaskCalendarPage({ currentUser, searchQuery = "" }) {
//   const [tasks, setTasks] = useState(loadSavedTasks);
//   const [employees, setEmployees] = useState([]);
//   const [loading, setLoading] = useState(false);

//   const [weekOffset, setWeekOffset] = useState(0);
//   const [localSearch, setLocalSearch] = useState("");
//   const [clientFilter, setClientFilter] = useState("ALL");
//   const [roleFilter, setRoleFilter] = useState("ALL"); // ALL | SMO | Video Editor

//   const syncAll = useCallback(async () => {
//     try {
//       setLoading(true);
//       const [taskList, empData] = await Promise.all([
//         fetchTasksFromApi().catch(() => loadSavedTasks()),
//         apiRequest("/employees").catch(() => []),
//       ]);
//       setTasks(taskList);
//       saveTasksToStorage(taskList);
//       setEmployees(Array.isArray(empData) ? empData : []);
//     } finally {
//       setLoading(false);
//     }
//   }, []);

//   useEffect(() => {
//     syncAll();
//   }, [syncAll]);

//   useEffect(() => {
//     const onTasksUpdated = () => setTasks(loadSavedTasks());
//     window.addEventListener("storage", onTasksUpdated);
//     window.addEventListener("dw_tasks_updated", onTasksUpdated);
//     return () => {
//       window.removeEventListener("storage", onTasksUpdated);
//       window.removeEventListener("dw_tasks_updated", onTasksUpdated);
//     };
//   }, []);

//   const weekDays = useMemo(() => {
//     const monday = getMondayOfWeek(new Date(), weekOffset);
//     return DAY_LABELS.map((label, idx) => {
//       const dt = new Date(monday);
//       dt.setDate(monday.getDate() + idx);
//       return { label, iso: toIsoDate(dt) };
//     });
//   }, [weekOffset]);

//   const weekIsoSet = useMemo(() => new Set(weekDays.map((d) => d.iso)), [weekDays]);

//   const combinedQuery = `${searchQuery} ${localSearch}`.trim().toLowerCase();

//   const clientOptions = useMemo(() => {
//     const set = new Set();
//     tasks.forEach((t) => {
//       if (t.clientName && String(t.clientName).trim()) set.add(String(t.clientName).trim());
//     });
//     return Array.from(set);
//   }, [tasks]);

//   // Build SMO & Video Editor employee rows (plus any assignee from tasks if employees API is empty)
//   const employeeRows = useMemo(() => {
//     const map = new Map();

//     employees.filter(isSmoOrVideoEditor).forEach((emp) => {
//       const key = String(emp.email || emp.name || emp._id || "").trim().toLowerCase();
//       if (!key) return;
//       map.set(key, {
//         key,
//         name: emp.name || emp.email,
//         email: String(emp.email || "").toLowerCase(),
//         roleTag: getRoleTag(emp),
//       });
//     });

//     if (map.size === 0) {
//       tasks.forEach((t) => {
//         const name = String(t.assignedToName || "").trim();
//         if (!name) return;
//         const key = String(t.assignedToEmail || name).trim().toLowerCase();
//         if (!map.has(key)) {
//           map.set(key, {
//             key,
//             name,
//             email: String(t.assignedToEmail || "").toLowerCase(),
//             roleTag: t.assignedToRole || "Team",
//           });
//         }
//       });
//     }

//     return Array.from(map.values()).filter((emp) => {
//       if (roleFilter === "ALL") return true;
//       return emp.roleTag.toLowerCase().includes(roleFilter.toLowerCase());
//     });
//   }, [employees, tasks, roleFilter]);

//   // Group tasks by employeeKey -> dateIso -> tasks[]
//   const taskMatrix = useMemo(() => {
//     const matrix = new Map();

//     tasks.forEach((t) => {
//       const dateIso = t.dueDate || t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
//       if (!weekIsoSet.has(dateIso)) return;

//       if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) return;

//       const empKey = String(t.assignedToEmail || t.assignedToName || "").trim().toLowerCase();
//       if (!empKey) return;

//       const matchesSearch =
//         !combinedQuery ||
//         String(t.title || "").toLowerCase().includes(combinedQuery) ||
//         String(t.clientName || "").toLowerCase().includes(combinedQuery) ||
//         String(t.assignedToName || "").toLowerCase().includes(combinedQuery) ||
//         String(t.description || "").toLowerCase().includes(combinedQuery) ||
//         dateIso.includes(combinedQuery);

//       if (!matchesSearch) return;

//       if (!matrix.has(empKey)) matrix.set(empKey, new Map());
//       const byDate = matrix.get(empKey);
//       if (!byDate.has(dateIso)) byDate.set(dateIso, []);
//       byDate.get(dateIso).push(t);
//     });

//     return matrix;
//   }, [tasks, weekIsoSet, clientFilter, combinedQuery]);

//   const visibleEmployees = useMemo(() => {
//     if (!combinedQuery) return employeeRows;
//     return employeeRows.filter((emp) => {
//       const nameMatch = emp.name.toLowerCase().includes(combinedQuery) || emp.roleTag.toLowerCase().includes(combinedQuery);
//       const byDate = taskMatrix.get(emp.key);
//       const hasTaskMatch = byDate && Array.from(byDate.values()).some((arr) => arr.length > 0);
//       return nameMatch || hasTaskMatch;
//     });
//   }, [employeeRows, taskMatrix, combinedQuery]);

//   return (
//     <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
//       <div
//         style={{
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           marginBottom: 18,
//           flexWrap: "wrap",
//           gap: 10,
//         }}
//       >
//         <PageHeader
//           title="Weekly Task Calendar (Mon – Sat)"
//           subtitle={`SMO & Video Editor schedule — ${weekDays[0]?.iso} to ${weekDays[5]?.iso} (User: ${currentUser?.name || "Portal"})`}
//         />
//         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
//           <button
//             type="button"
//             onClick={() => setWeekOffset((w) => w - 1)}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "8px 10px" }}
//           >
//             <ChevronLeft size={15} />
//           </button>
//           <button
//             type="button"
//             onClick={() => setWeekOffset(0)}
//             style={{ ...primaryBtn, background: weekOffset === 0 ? T.primary : T.surface, color: weekOffset === 0 ? "#fff" : T.text, border: `1px solid ${T.border}` }}
//           >
//             This Week
//           </button>
//           <button
//             type="button"
//             onClick={() => setWeekOffset((w) => w + 1)}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, padding: "8px 10px" }}
//           >
//             <ChevronRight size={15} />
//           </button>
//           <button
//             type="button"
//             onClick={syncAll}
//             style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, display: "inline-flex", alignItems: "center", gap: 6 }}
//           >
//             <RefreshCw size={14} /> {loading ? "Syncing..." : "Sync"}
//           </button>
//         </div>
//       </div>

//       {/* Filters + Search */}
//       <div
//         style={cardStyle({
//           padding: "12px 16px",
//           marginBottom: 16,
//           border: `1px solid ${T.border}`,
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           flexWrap: "wrap",
//           gap: 10,
//         })}
//       >
//         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
//           {["ALL", "SMO", "Video Editor"].map((role) => (
//             <button
//               key={role}
//               type="button"
//               onClick={() => setRoleFilter(role)}
//               style={{
//                 padding: "6px 12px",
//                 borderRadius: 8,
//                 border: `1px solid ${roleFilter === role ? T.primary : T.border}`,
//                 background: roleFilter === role ? T.primary : T.bg,
//                 color: roleFilter === role ? "#fff" : T.textSoft,
//                 fontSize: 12,
//                 fontWeight: 600,
//                 cursor: "pointer",
//               }}
//             >
//               {role === "ALL" ? "All (SMO + Video)" : role}
//             </button>
//           ))}

//           <select
//             value={clientFilter}
//             onChange={(e) => setClientFilter(e.target.value)}
//             style={{
//               padding: "6px 10px",
//               borderRadius: 8,
//               border: `1px solid ${T.border}`,
//               background: T.bg,
//               color: T.text,
//               fontSize: 12,
//               fontWeight: 600,
//             }}
//           >
//             <option value="ALL">All Clients</option>
//             {clientOptions.map((c) => (
//               <option key={c} value={c}>
//                 {c}
//               </option>
//             ))}
//           </select>
//         </div>

//         <div
//           style={{
//             display: "flex",
//             alignItems: "center",
//             gap: 8,
//             background: T.bg,
//             border: `1px solid ${T.border}`,
//             borderRadius: 9,
//             padding: "6px 11px",
//             minWidth: 240,
//           }}
//         >
//           <Search size={14} color={T.textFaint} />
//           <input
//             type="text"
//             placeholder="Search task, client, employee..."
//             value={localSearch}
//             onChange={(e) => setLocalSearch(e.target.value)}
//             style={{ border: "none", outline: "none", background: "transparent", width: "100%", fontSize: 12.5, color: T.text }}
//           />
//         </div>
//       </div>

//       {/* Calendar Matrix Table */}
//       <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, overflow: "hidden" })}>
//         <div style={{ overflowX: "auto" }}>
//           <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
//             <thead>
//               <tr style={{ background: T.bg, borderBottom: `1px solid ${T.border}` }}>
//                 <th
//                   style={{
//                     textAlign: "left",
//                     padding: "12px 14px",
//                     fontFamily: displayFont,
//                     fontSize: 12.5,
//                     fontWeight: 700,
//                     color: T.text,
//                     width: 210,
//                     position: "sticky",
//                     left: 0,
//                     background: T.bg,
//                     zIndex: 2,
//                     borderRight: `1px solid ${T.border}`,
//                   }}
//                 >
//                   Employee (SMO / Editor)
//                 </th>
//                 {weekDays.map((day) => (
//                   <th
//                     key={day.iso}
//                     style={{
//                       textAlign: "left",
//                       padding: "12px 12px",
//                       fontFamily: displayFont,
//                       fontSize: 12,
//                       fontWeight: 700,
//                       color: T.text,
//                       borderRight: `1px solid ${T.border}`,
//                     }}
//                   >
//                     <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
//                       <Calendar size={13} color={T.primary} /> {day.label}
//                     </div>
//                     <div style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint, marginTop: 2 }}>
//                       {day.iso}
//                     </div>
//                   </th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {visibleEmployees.length === 0 ? (
//                 <tr>
//                   <td colSpan={7} style={{ padding: 40, textAlign: "center", color: T.textFaint, fontSize: 13 }}>
//                     Is filter/week ke liye koi SMO ya Video Editor record nahi mila.
//                   </td>
//                 </tr>
//               ) : (
//                 visibleEmployees.map((emp) => {
//                   const byDate = taskMatrix.get(emp.key);
//                   return (
//                     <tr key={emp.key} style={{ borderBottom: `1px solid ${T.border}`, verticalAlign: "top" }}>
//                       <td
//                         style={{
//                           padding: "12px 14px",
//                           position: "sticky",
//                           left: 0,
//                           background: T.surface,
//                           zIndex: 1,
//                           borderRight: `1px solid ${T.border}`,
//                         }}
//                       >
//                         <div style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 13.5, color: T.text }}>
//                           {emp.name}
//                         </div>
//                         <span
//                           style={{
//                             display: "inline-block",
//                             marginTop: 4,
//                             fontFamily: monoFont,
//                             fontSize: 10.5,
//                             color: T.primary,
//                             background: T.bg,
//                             border: `1px solid ${T.border}`,
//                             padding: "2px 8px",
//                             borderRadius: 999,
//                           }}
//                         >
//                           {emp.roleTag}
//                         </span>
//                       </td>

//                       {weekDays.map((day) => {
//                         const dayTasks = byDate?.get(day.iso) || [];
//                         return (
//                           <td
//                             key={day.iso}
//                             style={{
//                               padding: 9,
//                               borderRight: `1px solid ${T.border}`,
//                               background: dayTasks.length ? T.surface : T.bg,
//                               minWidth: 135,
//                             }}
//                           >
//                             {dayTasks.length === 0 ? (
//                               <div style={{ fontSize: 11, color: T.textFaint, textAlign: "center", padding: "10px 0" }}>
//                                 —
//                               </div>
//                             ) : (
//                               <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
//                                 {dayTasks.map((task) => (
//                                   <div
//                                     key={getTaskId(task)}
//                                     style={{
//                                       background: T.bg,
//                                       border: `1px solid ${T.border}`,
//                                       borderLeft: `3px solid ${
//                                         task.status === "done" ? T.good : task.status === "ongoing" ? T.warn : T.primary
//                                       }`,
//                                       borderRadius: 7,
//                                       padding: "6px 8px",
//                                     }}
//                                   >
//                                     <div style={{ fontSize: 11.5, fontWeight: 700, color: T.text, lineHeight: 1.3 }}>
//                                       {task.title}
//                                     </div>
//                                     <div
//                                       style={{
//                                         display: "flex",
//                                         alignItems: "center",
//                                         gap: 4,
//                                         marginTop: 3,
//                                         fontSize: 10,
//                                         color: T.textSoft,
//                                       }}
//                                     >
//                                       <Building2 size={10} /> {task.clientName || "General"}
//                                     </div>
//                                   </div>
//                                 ))}
//                               </div>
//                             )}
//                           </td>
//                         );
//                       })}
//                     </tr>
//                   );
//                 })
//               )}
//             </tbody>
//           </table>
//         </div>
//       </div>
//     </div>
//   );
// }