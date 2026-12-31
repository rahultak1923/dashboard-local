import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Plus,
  CheckCircle2,
  Clock,
  Sparkles,
  UserPlus,
  X,
  Wand2,
} from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
import { apiRequest } from "../api";
import { loadSavedTasks, saveTasksToStorage, getLocalDateStr } from "./TaskManagerPage";

const MASTER_STORAGE_KEY = "contentpulse_clients";
const PLANNER_STORAGE_KEY = "dw_client_content_charts_v1";
const SHEET_PLANS_KEY = "dw_working_sheet_plans_v1"; // Generated custom month plans

const DEFAULT_CLIENTS = [
  { id: "bansal", name: "Bansal", billingDay: 1, reel: 8, story: 8, carousel: 8 },
  { id: "ramakant", name: "Ramakant", billingDay: 5, reel: 5, story: 5, carousel: 5 },
  { id: "mittal", name: "Mittal", billingDay: 10, reel: 10, story: 8, carousel: 8 },
  { id: "nanuwala", name: "Nanuwala", billingDay: 10, reel: 10, story: 8, carousel: 8 },
  { id: "taazafal", name: "Taaza Fal", billingDay: 10, reel: 8, story: 7, carousel: 7 },
  { id: "rajapark", name: "Raja Park", billingDay: 1, reel: 8, story: 7, carousel: 7 },
  { id: "archana", name: "Archana Hospital", billingDay: 15, reel: 8, story: 7, carousel: 7 },
  { id: "nikki", name: "Nikki's Pride", billingDay: 1, reel: 8, story: 7, carousel: 7 },
  { id: "mgc", name: "MGC Kart", billingDay: 1, reel: 8, story: 7, carousel: 7 },
  { id: "induli", name: "Induli", billingDay: 1, reel: 8, story: 7, carousel: 7 },
  { id: "jinee", name: "Jinee", billingDay: 1, reel: 8, story: 7, carousel: 7 },
  { id: "hayat", name: "Hayat", billingDay: 20, reel: 8, story: 7, carousel: 7 },
  { id: "pietra", name: "Pietra", billingDay: 1, reel: 8, story: 7, carousel: 7 },
  { id: "brothers-khatu", name: "Brothers Khatu", billingDay: 22, reel: 6, story: 7, carousel: 7 },
  { id: "brothers-mahua", name: "Brothers Mahua", billingDay: 22, reel: 6, story: 7, carousel: 7 },
  { id: "brothers-kukas", name: "Brothers Kukas", billingDay: 22, reel: 6, story: 7, carousel: 7 },
  { id: "archerior", name: "Archerior", billingDay: 1, reel: 8, story: 7, carousel: 7 },
];

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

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
          reel: Math.max(0, Number(c.reel ?? c.reels) || 0),
          story: Math.max(0, Number(c.story ?? c.stories) || 0),
          carousel: Math.max(0, Number(c.carousel ?? c.carousels) || 0),
          team: c.team || "Unassigned",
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
          reel: Math.max(0, Number(c.reels ?? c.reel) || 0),
          story: Math.max(0, Number(c.stories ?? c.story) || 0),
          carousel: Math.max(0, Number(c.carousels ?? c.carousel) || 0),
          team: c.team || "Unassigned",
        }));
      }
    }
    return DEFAULT_CLIENTS;
  } catch {
    return DEFAULT_CLIENTS;
  }
};

const loadSavedPlans = () => {
  try {
    return JSON.parse(localStorage.getItem(SHEET_PLANS_KEY) || "{}");
  } catch {
    return {};
  }
};

const getCycleEndDay = (billingDay, totalDays) => {
  const safeStart = Math.min(totalDays, Math.max(1, Number(billingDay) || 1));
  return safeStart === 1 ? totalDays : safeStart - 1;
};

const getCycleDayOffset = (billingDay, year, month, day) => {
  const current = new Date(year, month, day);
  const start =
    day >= billingDay
      ? new Date(year, month, billingDay)
      : new Date(year, month - 1, billingDay);
  return Math.max(0, Math.floor((current - start) / (1000 * 60 * 60 * 24)));
};

const getDayCellValues = (client, year, month, day, weekday, totalDays) => {
  const endDay = getCycleEndDay(client.billingDay, totalDays);
  const isEndDay = day === endDay;
  const isNewDay = day === client.billingDay;

  if (weekday === 0) {
    return { isOff: true, isNewDay, isEndDay, reel: "", story: "", carousel: "" };
  }

  const offset = getCycleDayOffset(client.billingDay, year, month, day);

  let reel = "";
  let story = "";
  let carousel = "";

  if ((weekday === 1 || weekday === 4) && client.reel > 0) {
    reel = `Reel ${(offset % client.reel) + 1}`;
  }
  if ((weekday === 3 || weekday === 6) && client.story > 0) {
    story = `Story ${(offset % client.story) + 1}`;
  }
  if ((weekday === 2 || weekday === 5) && client.carousel > 0) {
    carousel = `Carousel ${(offset % client.carousel) + 1}`;
  }

  return { isOff: false, isNewDay, isEndDay, reel, story, carousel };
};

const CELL_STYLES = {
  reel: { bg: "#E0F2FE", color: "#0369A1", border: "#BAE6FD" },
  story: { bg: "#F3E8FF", color: "#7E22CE", border: "#E9D5FF" },
  carousel: { bg: "#DCFCE7", color: "#15803D", border: "#BBF7D0" },
};

export default function SocialMediaWorkingSheetPage({ currentUser, searchQuery = "" }) {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(0); // 0 = Jan

  const [clients, setClients] = useState(loadClients);
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState(loadSavedTasks);
  const [savedPlans, setSavedPlans] = useState(loadSavedPlans);

  const [clientFilter, setClientFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | PENDING | ASSIGNED | DONE
  const [localSearch, setLocalSearch] = useState("");
  const [busyKey, setBusyKey] = useState("");

  // Assign / Status Modal state
  const [activeCell, setActiveCell] = useState(null);
  // { client, iso, type, label, existingTask }
  const [selectedEmpKey, setSelectedEmpKey] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("assigned");
  const [cellNote, setCellNote] = useState("");

  // Generate Month Modal state
  const [genOpen, setGenOpen] = useState(false);
  const [genYear, setGenYear] = useState(2027);
  const [genMonth, setGenMonth] = useState(1); // Feb default
  const [genAutoAssignEmp, setGenAutoAssignEmp] = useState("");

  useEffect(() => {
    apiRequest("/employees")
      .then((res) => {
        if (Array.isArray(res)) setEmployees(res);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const syncStorage = () => {
      setClients(loadClients());
      setTasks(loadSavedTasks());
      setSavedPlans(loadSavedPlans());
    };
    window.addEventListener("storage", syncStorage);
    window.addEventListener("dw_clients_updated", syncStorage);
    window.addEventListener("dw_tasks_updated", syncStorage);
    return () => {
      window.removeEventListener("storage", syncStorage);
      window.removeEventListener("dw_clients_updated", syncStorage);
      window.removeEventListener("dw_tasks_updated", syncStorage);
    };
  }, []);

  const actorName = currentUser?.name || currentUser?.email || "Admin";
  const actorEmail = (currentUser?.email || "").toLowerCase();
  const query = `${searchQuery} ${localSearch}`.trim().toLowerCase();

  const monthKey = `${year}-${pad2(month + 1)}`;

  const visibleClients = useMemo(() => {
    return clients.filter((c) => {
      if (clientFilter !== "ALL" && c.name !== clientFilter) return false;
      if (query && !c.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [clients, clientFilter, query]);

  const totalDays = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);

  const monthDays = useMemo(() => {
    const todayStr = getLocalDateStr(0);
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
        isToday: iso === todayStr,
      };
    });
  }, [year, month, totalDays]);

  const changeMonth = (delta) => {
    const dt = new Date(year, month + delta, 1);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth());
  };

  // Find task linked to a specific cell (client + date + asset label)
  const findTaskForCell = useCallback(
    (clientName, iso, label) => {
      if (!label) return null;
      const targetTitle = `${label} — ${clientName}`.toLowerCase();
      return (
        tasks.find(
          (t) =>
            String(t.title || "").toLowerCase() === targetTitle &&
            (t.dueDate || t.createdDate || "") === iso
        ) || null
      );
    },
    [tasks]
  );

  // Month stats (Total / Done / Assigned / Pending)
  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    let assigned = 0;

    monthDays.forEach((d) => {
      if (d.isOff) return;
      visibleClients.forEach((c) => {
        const vals = getDayCellValues(c, year, month, d.day, d.weekday, totalDays);
        [vals.reel, vals.story, vals.carousel].forEach((lbl) => {
          if (!lbl) return;
          total += 1;
          const t = findTaskForCell(c.name, d.iso, lbl);
          if (t) {
            if (t.status === "done") done += 1;
            else assigned += 1;
          }
        });
      });
    });

    return { total, done, assigned, pending: Math.max(0, total - done - assigned) };
  }, [monthDays, visibleClients, year, month, totalDays, findTaskForCell]);

  const openCellModal = (client, iso, type, label, existingTask) => {
    setActiveCell({ client, iso, type, label, existingTask });
    if (existingTask) {
      setSelectedEmpKey(existingTask.assignedToEmail || existingTask.assignedToName || "");
      setSelectedStatus(existingTask.status || "assigned");
      setCellNote(existingTask.description || "");
    } else {
      setSelectedEmpKey(actorEmail || actorName);
      setSelectedStatus("assigned");
      setCellNote(`From Social Media Working Sheet (${iso}).`);
    }
  };

  const closeCellModal = () => {
    setActiveCell(null);
    setSelectedEmpKey("");
    setSelectedStatus("assigned");
    setCellNote("");
  };

  const handleSaveCell = async (e) => {
    e.preventDefault();
    if (!activeCell) return;

    const { client, iso, label, existingTask } = activeCell;
    const empObj = employees.find(
      (emp) =>
        String(emp.email || "").toLowerCase() === selectedEmpKey.toLowerCase() ||
        String(emp.name || "").toLowerCase() === selectedEmpKey.toLowerCase()
    );

    const assignedToName = empObj?.name || selectedEmpKey || actorName;
    const assignedToEmail = empObj?.email || (selectedEmpKey.includes("@") ? selectedEmpKey : actorEmail);

    const key = `${client.id}-${iso}-${label}`;
    setBusyKey(key);

    try {
      if (existingTask) {
        const updatedTask = {
          ...existingTask,
          assignedToName,
          assignedToEmail,
          status: selectedStatus,
          description: cellNote,
        };
        const id = existingTask.id || existingTask._id;
        if (id) {
          await apiRequest(`/tasks/${id}`, "PUT", updatedTask).catch(() => null);
        }
        setTasks((prev) => {
          const next = prev.map((t) =>
            (t.id && t.id === existingTask.id) || (t._id && t._id === existingTask._id)
              ? updatedTask
              : t
          );
          saveTasksToStorage(next);
          window.dispatchEvent(new Event("dw_tasks_updated"));
          return next;
        });
      } else {
        const payload = {
          clientName: client.name,
          title: `${label} — ${client.name}`,
          description: cellNote || `From Social Media Working Sheet (${iso}).`,
          priority: "Medium",
          dueDate: iso,
          createdDate: getLocalDateStr(0),
          status: selectedStatus,
          postingStage: selectedStatus === "done" ? "done" : "assigned",
          assignedToName,
          assignedToEmail,
          createdByName: actorName,
          createdByEmail: actorEmail,
        };
        const res = await apiRequest("/tasks", "POST", payload).catch(() => null);
        const created = res?.task || { ...payload, id: `TSK-${Date.now().toString().slice(-6)}` };
        setTasks((prev) => {
          const next = [created, ...prev];
          saveTasksToStorage(next);
          window.dispatchEvent(new Event("dw_tasks_updated"));
          return next;
        });
      }
      closeCellModal();
    } finally {
      setBusyKey("");
    }
  };

  // Mark Done quickly without opening modal
  const handleQuickToggleDone = async (e, task) => {
    e.stopPropagation();
    if (!task) return;
    const nextStatus = task.status === "done" ? "assigned" : "done";
    const updatedTask = { ...task, status: nextStatus };
    const id = task.id || task._id;
    if (id) {
      await apiRequest(`/tasks/${id}`, "PUT", updatedTask).catch(() => null);
    }
    setTasks((prev) => {
      const next = prev.map((t) =>
        (t.id && t.id === task.id) || (t._id && t._id === task._id) ? updatedTask : t
      );
      saveTasksToStorage(next);
      window.dispatchEvent(new Event("dw_tasks_updated"));
      return next;
    });
  };

  // Generate Month Sheet (e.g. Feb 2027) and optionally auto-assign tasks
  const handleGenerateMonth = (e) => {
    e.preventDefault();
    const targetKey = `${genYear}-${pad2(genMonth + 1)}`;
    const targetDays = new Date(genYear, genMonth + 1, 0).getDate();

    const nextPlans = {
      ...savedPlans,
      [targetKey]: {
        generatedAt: new Date().toISOString(),
        clientCount: clients.length,
      },
    };
    setSavedPlans(nextPlans);
    try {
      localStorage.setItem(SHEET_PLANS_KEY, JSON.stringify(nextPlans));
    } catch {}

    // If user selected an employee for bulk auto-assign, create missing tasks for that month
    if (genAutoAssignEmp) {
      const empObj = employees.find(
        (emp) =>
          String(emp.email || "").toLowerCase() === genAutoAssignEmp.toLowerCase() ||
          String(emp.name || "").toLowerCase() === genAutoAssignEmp.toLowerCase()
      );
      const assignedToName = empObj?.name || genAutoAssignEmp;
      const assignedToEmail = empObj?.email || (genAutoAssignEmp.includes("@") ? genAutoAssignEmp : "");

      const newTasks = [];
      for (let d = 1; d <= targetDays; d++) {
        const dt = new Date(genYear, genMonth, d);
        const weekday = dt.getDay();
        if (weekday === 0) continue;
        const iso = `${genYear}-${pad2(genMonth + 1)}-${pad2(d)}`;

        clients.forEach((c) => {
          const vals = getDayCellValues(c, genYear, genMonth, d, weekday, targetDays);
          [vals.reel, vals.story, vals.carousel].forEach((lbl) => {
            if (!lbl) return;
            const exists = findTaskForCell(c.name, iso, lbl);
            if (!exists) {
              newTasks.push({
                id: `TSK-${genYear}${pad2(genMonth + 1)}${pad2(d)}-${c.id}-${lbl.replace(/\s+/g, "")}`,
                clientName: c.name,
                title: `${lbl} — ${c.name}`,
                description: `Auto-generated for ${MONTH_NAMES[genMonth]} ${genYear}`,
                priority: "Medium",
                dueDate: iso,
                createdDate: getLocalDateStr(0),
                status: "assigned",
                postingStage: "assigned",
                assignedToName,
                assignedToEmail,
                createdByName: actorName,
                createdByEmail: actorEmail,
              });
            }
          });
        });
      }

      if (newTasks.length) {
        setTasks((prev) => {
          const next = [...newTasks, ...prev];
          saveTasksToStorage(next);
          window.dispatchEvent(new Event("dw_tasks_updated"));
          return next;
        });
      }
    }

    setYear(genYear);
    setMonth(genMonth);
    setGenOpen(false);
  };

  const renderSlotCell = (client, dayObj, type, label, isNewDay, isEndDay) => {
    const bg = isNewDay ? "#DCFCE7" : isEndDay ? "#FEE2E2" : dayObj.isOff ? "#F8FAFC" : "transparent";

    if (!label) {
      return (
        <td
          style={{
            borderLeft: `1px solid ${T.border}`,
            padding: "4px 2px",
            textAlign: "center",
            background: bg,
            color: isNewDay ? "#15803D" : isEndDay ? "#B91C1C" : T.textFaint,
            fontSize: 10,
            fontFamily: monoFont,
          }}
        >
          {isNewDay && type === "story" ? "NEW" : isEndDay && type === "story" ? "END" : "-"}
        </td>
      );
    }

    const existingTask = findTaskForCell(client.name, dayObj.iso, label);
    const isDone = existingTask?.status === "done";
    const isAssigned = Boolean(existingTask && !isDone);
    const state = isDone ? "DONE" : isAssigned ? "ASSIGNED" : "PENDING";

    if (statusFilter !== "ALL" && statusFilter !== state) {
      return (
        <td style={{ borderLeft: `1px solid ${T.border}`, padding: "4px 2px", textAlign: "center", background: bg, opacity: 0.25 }}>
          —
        </td>
      );
    }

    const st = CELL_STYLES[type];
    const btnBg = isDone ? "#16A34A" : isAssigned ? "#FEF3C7" : st.bg;
    const btnColor = isDone ? "#fff" : isAssigned ? "#92400E" : st.color;
    const btnBorder = isDone ? "#15803D" : isAssigned ? "#F59E0B" : st.border;

    const shortEmp = existingTask?.assignedToName
      ? existingTask.assignedToName.split(" ")[0]
      : "";

    return (
      <td
        style={{
          borderLeft: `1px solid ${T.border}`,
          padding: "4px 2px",
          textAlign: "center",
          background: bg,
        }}
      >
        <button
          type="button"
          title={
            existingTask
              ? `${label} (${state}) • Assigned: ${existingTask.assignedToName || "—"}`
              : `Click to assign ${label}`
          }
          onClick={() => openCellModal(client, dayObj.iso, type, label, existingTask)}
          style={{
            border: `1px solid ${btnBorder}`,
            background: btnBg,
            color: btnColor,
            borderRadius: 5,
            padding: "2px 5px",
            fontSize: 9.5,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            whiteSpace: "nowrap",
            lineHeight: 1.2,
          }}
        >
          {isDone ? (
            <CheckCircle2 size={10} onClick={(e) => handleQuickToggleDone(e, existingTask)} />
          ) : isAssigned ? (
            <Clock size={9} onClick={(e) => handleQuickToggleDone(e, existingTask)} />
          ) : type === "story" ? (
            <Sparkles size={9} />
          ) : (
            <Plus size={9} />
          )}
          <span>{label}</span>
          {shortEmp && (
            <span style={{ opacity: 0.8, fontWeight: 600 }}>•{shortEmp.slice(0, 4)}</span>
          )}
        </button>
      </td>
    );
  };

  const totalTableWidth = 148 + visibleClients.length * 222;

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
          title="Social Media Working Sheet"
          subtitle="Click kisi bhi cell par → Assign & Done/Pending mark karein"
        />

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => {
              const nextDt = new Date(year, month + 1, 1);
              setGenYear(nextDt.getFullYear());
              setGenMonth(nextDt.getMonth());
              setGenOpen(true);
            }}
            style={{
              ...primaryBtn,
              padding: "6px 12px",
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Wand2 size={13} /> Generate Month Sheet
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

      {/* Compact Toolbar + Progress Counters */}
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

          {[
            { id: "ALL", label: `All (${stats.total})` },
            { id: "PENDING", label: `Pending (${stats.pending})` },
            { id: "ASSIGNED", label: `Assigned (${stats.assigned})` },
            { id: "DONE", label: `Done (${stats.done})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              style={{
                padding: "4px 9px",
                borderRadius: 7,
                border: `1px solid ${statusFilter === f.id ? T.primary : T.border}`,
                background: statusFilter === f.id ? T.primary : T.bg,
                color: statusFilter === f.id ? "#fff" : T.textSoft,
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {f.label}
            </button>
          ))}

          <div style={{ display: "flex", alignItems: "center", gap: 5, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 7, padding: "4px 8px" }}>
            <Search size={12} color={T.textFaint} />
            <input
              type="text"
              placeholder="Search client..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              style={{ border: "none", outline: "none", background: "transparent", fontSize: 11.5, width: 120 }}
            />
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontFamily: monoFont, flexWrap: "wrap" }}>
          <span style={{ padding: "2px 6px", borderRadius: 5, background: "#16A34A", color: "#fff" }}>✓ Done</span>
          <span style={{ padding: "2px 6px", borderRadius: 5, background: "#FEF3C7", color: "#92400E" }}>⏳ Assigned</span>
          <span style={{ padding: "2px 6px", borderRadius: 5, background: "#FEE2E2", color: "#B91C1C" }}>End</span>
          <span style={{ padding: "2px 6px", borderRadius: 5, background: "#DCFCE7", color: "#15803D" }}>New</span>
          {savedPlans[monthKey] && (
            <span style={{ padding: "2px 6px", borderRadius: 5, background: "#EFF6FF", color: T.primary }}>
              Saved Plan
            </span>
          )}
        </div>
      </div>

      {/* Full-Width Grouped Matrix Table */}
      <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden", width: "100%" })}>
        <div style={{ overflowX: "auto", overflowY: "auto", maxHeight: "calc(100vh - 195px)", width: "100%" }}>
          <table style={{ width: "100%", minWidth: totalTableWidth, tableLayout: "fixed", borderCollapse: "collapse" }}>
            <colgroup>
              <col style={{ width: 98 }} />
              <col style={{ width: 50 }} />
              {visibleClients.map((c) => (
                <React.Fragment key={`${c.id}-col`}>
                  <col style={{ width: 70 }} />
                  <col style={{ width: 72 }} />
                  <col style={{ width: 80 }} />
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
                    <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "2px solid rgba(255,255,255,0.22)" }}>Reel</th>
                    <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>Story</th>
                    <th style={{ padding: "4px 2px", fontSize: 10, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>Carousel</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>

            <tbody>
              {monthDays.map((d) => (
                <tr
                  key={d.iso}
                  style={{
                    background: d.isToday ? "#EFF6FF" : d.isOff ? "#F8FAFC" : T.surface,
                    borderBottom: `1px solid ${T.border}`,
                  }}
                >
                  <td
                    style={{
                      position: "sticky",
                      left: 0,
                      background: d.isToday ? "#DBEAFE" : d.isOff ? "#F1F5F9" : T.surface,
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
                      background: d.isToday ? "#DBEAFE" : d.isOff ? "#F1F5F9" : T.surface,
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
                    const vals = getDayCellValues(c, year, month, d.day, d.weekday, totalDays);
                    return (
                      <React.Fragment key={`${c.id}-${d.iso}`}>
                        {renderSlotCell(c, d, "reel", vals.reel, vals.isNewDay, vals.isEndDay)}
                        {renderSlotCell(c, d, "story", vals.story, vals.isNewDay, vals.isEndDay)}
                        {renderSlotCell(c, d, "carousel", vals.carousel, vals.isNewDay, vals.isEndDay)}
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign & Status Modal */}
      {activeCell && (
        <div
          onClick={closeCellModal}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              width: "100%",
              maxWidth: 420,
              borderRadius: 14,
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.2)",
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h3 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
                  {activeCell.label} — {activeCell.client.name}
                </h3>
                <div style={{ fontFamily: monoFont, fontSize: 11, color: T.textSoft, marginTop: 2 }}>
                  Date: {activeCell.iso}
                </div>
              </div>
              <button
                type="button"
                onClick={closeCellModal}
                style={{ border: "none", background: "#f1f5f9", borderRadius: "50%", width: 28, height: 28, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSaveCell}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft, display: "block", marginBottom: 4 }}>
                    Assign To Employee
                  </label>
                  <select
                    value={selectedEmpKey}
                    onChange={(e) => setSelectedEmpKey(e.target.value)}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 13 }}
                  >
                    <option value={actorEmail || actorName}>{actorName} (Self)</option>
                    {employees.map((emp) => {
                      const val = String(emp.email || emp.name || "").toLowerCase();
                      return (
                        <option key={val} value={val}>
                          {emp.name} {emp.role ? `(${emp.role})` : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft, display: "block", marginBottom: 4 }}>
                    Work Status
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[
                      { id: "assigned", label: "⏳ Assigned (Pending)" },
                      { id: "done", label: "✓ Done" },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedStatus(s.id)}
                        style={{
                          flex: 1,
                          padding: "8px 10px",
                          borderRadius: 8,
                          border: `1.5px solid ${selectedStatus === s.id ? (s.id === "done" ? "#16A34A" : T.primary) : T.border}`,
                          background: selectedStatus === s.id ? (s.id === "done" ? "#DCFCE7" : "#EFF6FF") : "#fff",
                          color: selectedStatus === s.id ? (s.id === "done" ? "#15803D" : T.primary) : T.textSoft,
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft, display: "block", marginBottom: 4 }}>
                    Note (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={cellNote}
                    onChange={(e) => setCellNote(e.target.value)}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 12.5, resize: "vertical" }}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <button
                  type="button"
                  onClick={closeCellModal}
                  style={{ background: "#f1f5f9", color: T.text, border: "none", padding: "8px 14px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyKey === `${activeCell.client.id}-${activeCell.iso}-${activeCell.label}`}
                  style={{ ...primaryBtn, padding: "8px 16px", borderRadius: 8, display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <UserPlus size={14} /> {activeCell.existingTask ? "Update" : "Assign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generate Month Form Modal (e.g. Feb 2027) */}
      {genOpen && (
        <div
          onClick={() => setGenOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              width: "100%",
              maxWidth: 420,
              borderRadius: 14,
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.2)",
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
                Generate Month Sheet
              </h3>
              <button
                type="button"
                onClick={() => setGenOpen(false)}
                style={{ border: "none", background: "#f1f5f9", borderRadius: "50%", width: 28, height: 28, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleGenerateMonth}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft, display: "block", marginBottom: 4 }}>
                    Month
                  </label>
                  <select
                    value={genMonth}
                    onChange={(e) => setGenMonth(Number(e.target.value))}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 13 }}
                  >
                    {MONTH_NAMES.map((m, idx) => (
                      <option key={m} value={idx}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft, display: "block", marginBottom: 4 }}>
                    Year
                  </label>
                  <input
                    type="number"
                    min={2026}
                    max={2030}
                    value={genYear}
                    onChange={(e) => setGenYear(Number(e.target.value))}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 13 }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft, display: "block", marginBottom: 4 }}>
                  Optional: Auto-Assign All Tasks To
                </label>
                <select
                  value={genAutoAssignEmp}
                  onChange={(e) => setGenAutoAssignEmp(e.target.value)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 13 }}
                >
                  <option value="">Sirf Sheet Generate Karein (Manual Assign)</option>
                  {employees.map((emp) => {
                    const val = String(emp.email || emp.name || "").toLowerCase();
                    return (
                      <option key={val} value={val}>
                        {emp.name} {emp.role ? `(${emp.role})` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <button
                  type="button"
                  onClick={() => setGenOpen(false)}
                  style={{ background: "#f1f5f9", color: T.text, border: "none", padding: "8px 14px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ ...primaryBtn, padding: "8px 16px", borderRadius: 8, display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Wand2 size={14} /> Generate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}