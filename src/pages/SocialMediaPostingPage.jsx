import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Building2,
  UserCheck,
  Inbox,
  Send,
  GripVertical,
  ArrowRight,
  X,
  Calendar,
  Filter,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
import { apiRequest } from "../api";
import {
  loadSavedTasks,
  saveTasksToStorage,
  getLocalDateStr,
  getTaskCompletionDate,
  fetchTasksFromApi,
  getTaskId,
} from "./TaskManagerPage";

const getInitialLetter = (name) => {
  const clean = String(name || "").trim();
  return clean ? clean.charAt(0).toUpperCase() : "U";
};

const getEffectiveStage = (task) => {
  if (task.postingStage === "posting") return "posting";
  if (task.status === "done" || task.postingStage === "received") return "received";
  return "assigned";
};

export default function SocialMediaPostingPage({ currentUser, searchQuery = "" }) {
  const [tasks, setTasks] = useState(loadSavedTasks);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverZone, setDragOverZone] = useState(null);
  const [activePosterPopup, setActivePosterPopup] = useState(null);

  // Default today: shows today + pending carry-over due tasks (hides future due dates)
  const [dateFilterMode, setDateFilterMode] = useState("today");
  const [customFilterDate, setCustomFilterDate] = useState(getLocalDateStr(0));
  const [clientFilter, setClientFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");

  const actorName = currentUser?.name || currentUser?.email || "User";
  const actorEmail = (currentUser?.email || "").toLowerCase();
  const actorRole = currentUser?.role || "Employee";

  const loadTasks = useCallback(async () => {
    try {
      setLoadingTasks(true);
      const list = await fetchTasksFromApi();
      setTasks(list);
      saveTasksToStorage(list);
    } catch {
      setTasks(loadSavedTasks());
    } finally {
      setLoadingTasks(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const syncTasks = () => {
      setTasks(loadSavedTasks());
    };
    window.addEventListener("storage", syncTasks);
    window.addEventListener("dw_tasks_updated", syncTasks);
    return () => {
      window.removeEventListener("storage", syncTasks);
      window.removeEventListener("dw_tasks_updated", syncTasks);
    };
  }, []);

  const markAsPosted = async (taskId) => {
    const target = tasks.find((t) => getTaskId(t) === taskId);
    if (!target || getEffectiveStage(target) !== "received") return;

    const nowIsoDate = getLocalDateStr(0);
    const updatedFields = {
      status: "done",
      postingStage: "posting",
      completedDate: target.completedDate || nowIsoDate,
      postedDate: nowIsoDate,
      postedByName: actorName,
      postedByEmail: actorEmail,
      postedByRole: actorRole,
      postedAt: new Date().toLocaleString("en-IN"),
    };

    setTasks((prev) => {
      const updated = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
      saveTasksToStorage(updated);
      return updated;
    });
    setActivePosterPopup(null);

    if (target._id) {
      try {
        const res = await apiRequest(`/tasks/${target._id}`, "PUT", updatedFields);
        if (res?.task) {
          setTasks((prev) => {
            const next = prev.map((t) => (getTaskId(t) === taskId ? res.task : t));
            saveTasksToStorage(next);
            return next;
          });
        }
      } catch {
        // local state already updated
      }
    }
  };

  const revertToReceived = async (taskId) => {
    const target = tasks.find((t) => getTaskId(t) === taskId);
    if (!target) return;

    const updatedFields = {
      postingStage: "received",
      postedDate: "",
      postedByName: "",
      postedByEmail: "",
      postedByRole: "",
      postedAt: "",
    };

    setTasks((prev) => {
      const updated = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
      saveTasksToStorage(updated);
      return updated;
    });
    setActivePosterPopup(null);

    if (target._id) {
      try {
        const res = await apiRequest(`/tasks/${target._id}`, "PUT", updatedFields);
        if (res?.task) {
          setTasks((prev) => {
            const next = prev.map((t) => (getTaskId(t) === taskId ? res.task : t));
            saveTasksToStorage(next);
            return next;
          });
        }
      } catch {
        // local state already updated
      }
    }
  };

  const handleDragStart = (e, taskId) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDropOnPosting = (e) => {
    e.preventDefault();
    const idFromTransfer = e.dataTransfer.getData("text/plain");
    const targetId = idFromTransfer || draggedTaskId;
    if (targetId) {
      markAsPosted(targetId);
    }
    setDraggedTaskId(null);
    setDragOverZone(null);
  };

  const todayStr = getLocalDateStr(0);
  const yesterdayStr = getLocalDateStr(-1);

  const clientList = useMemo(() => {
    const set = new Set();
    tasks.forEach((t) => {
      if (t.clientName) set.add(t.clientName);
    });
    return Array.from(set);
  }, [tasks]);

  // Social Media Posting: keeps all employees' tasks visible
  const dateFilteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const stage = getEffectiveStage(t);
      const taskDueDate = t.dueDate || t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
      const completionDate = getTaskCompletionDate(t);
      const postedDate = t.postedDate || completionDate;

      if (dateFilterMode === "today") {
        if (stage === "posting") {
          if (postedDate !== todayStr) return false;
        } else if (stage === "received") {
          if (completionDate !== todayStr) return false;
        } else {
          // Today + previous pending due tasks; hide future due dates
          if (!taskDueDate || taskDueDate > todayStr) return false;
        }
      } else if (dateFilterMode === "yesterday") {
        const target =
          stage === "posting" ? postedDate : stage === "received" ? completionDate : taskDueDate;
        if (target !== yesterdayStr) return false;
      } else if (dateFilterMode === "custom" && customFilterDate) {
        const target =
          stage === "posting" ? postedDate : stage === "received" ? completionDate : taskDueDate;
        if (target !== customFilterDate) return false;
      }

      if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        (t.clientName || "").toLowerCase().includes(q) ||
        (t.title || "").toLowerCase().includes(q) ||
        (t.assignedToName || "").toLowerCase().includes(q) ||
        (t.postedByName || "").toLowerCase().includes(q)
      );
    });
  }, [tasks, dateFilterMode, todayStr, yesterdayStr, customFilterDate, clientFilter, searchQuery]);

  const stats = useMemo(() => {
    let assignedCount = 0;
    let receivedCount = 0;
    let postingCount = 0;
    dateFilteredTasks.forEach((t) => {
      const st = getEffectiveStage(t);
      if (st === "assigned") assignedCount += 1;
      else if (st === "received") receivedCount += 1;
      else if (st === "posting") postingCount += 1;
    });
    return {
      total: dateFilteredTasks.length,
      assigned: assignedCount,
      received: receivedCount,
      posting: postingCount,
    };
  }, [dateFilteredTasks]);

  const visibleRows = useMemo(() => {
    if (stageFilter === "ALL") return dateFilteredTasks;
    return dateFilteredTasks.filter((t) => getEffectiveStage(t) === stageFilter);
  }, [dateFilteredTasks, stageFilter]);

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
          title="Social Media Posting Tracker"
          subtitle="Due date & completion date wise client tasks — aaj ke + pending purane tasks (future hide)"
        />
        <button
          type="button"
          onClick={loadTasks}
          style={{
            ...primaryBtn,
            background: T.surface,
            color: T.text,
            border: `1px solid ${T.border}`,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <RefreshCw size={14} /> {loadingTasks ? "Syncing..." : "Sync Tasks"}
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 14,
          marginBottom: 18,
        }}
      >
        {[
          {
            key: "ALL",
            label: "Total Client Tasks",
            value: stats.total,
            sub: "Filtered view",
            color: T.primary,
            soft: T.bg,
            Icon: Layers,
          },
          {
            key: "assigned",
            label: "In Progress / Assigned",
            value: stats.assigned,
            sub: "Working on Task Board",
            color: T.accent || T.primary,
            soft: T.bg,
            Icon: Clock,
          },
          {
            key: "received",
            label: "Received (Ready to Post)",
            value: stats.received,
            sub: "Done on Task Board",
            color: T.warn,
            soft: T.warnSoft,
            Icon: Inbox,
          },
          {
            key: "posting",
            label: "Posted Live",
            value: stats.posting,
            sub: "Completed posting",
            color: T.good,
            soft: T.goodSoft,
            Icon: CheckCircle2,
          },
        ].map((item) => {
          const KpiIcon = item.Icon;
          const active = stageFilter === item.key;
          return (
            <div
              key={item.key}
              onClick={() => setStageFilter(item.key)}
              style={cardStyle({
                padding: "14px 16px",
                cursor: "pointer",
                border: active ? `1.5px solid ${item.color}` : `1px solid ${T.border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              })}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>{item.label}</div>
                <div style={{ fontFamily: displayFont, fontSize: 24, fontWeight: 700, color: T.text, margin: "2px 0" }}>
                  {item.value < 10 ? `0${item.value}` : item.value}
                </div>
                <div style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint }}>{item.sub}</div>
              </div>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: item.soft,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <KpiIcon size={18} color={item.color} />
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={cardStyle({
          padding: "12px 16px",
          marginBottom: 18,
          border: `1px solid ${T.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        })}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              fontSize: 12,
              fontWeight: 700,
              color: T.textSoft,
              marginRight: 4,
            }}
          >
            <Calendar size={14} color={T.primary} /> Schedule:
          </span>
          {[
            { id: "today", label: `Today (+ Pending) (${todayStr})` },
            { id: "yesterday", label: `Kal / Yesterday (${yesterdayStr})` },
            { id: "all", label: "All Dates" },
            { id: "custom", label: "Select Date" },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setDateFilterMode(btn.id)}
              style={{
                padding: "6px 11px",
                borderRadius: 8,
                border: `1px solid ${dateFilterMode === btn.id ? T.primary : T.border}`,
                background: dateFilterMode === btn.id ? T.primary : T.bg,
                color: dateFilterMode === btn.id ? "#fff" : T.textSoft,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {btn.label}
            </button>
          ))}
          {dateFilterMode === "custom" && (
            <input
              type="date"
              value={customFilterDate}
              onChange={(e) => setCustomFilterDate(e.target.value)}
              style={{
                padding: "5px 10px",
                borderRadius: 8,
                border: `1px solid ${T.primary}`,
                background: T.surface,
                color: T.text,
                fontSize: 12,
              }}
            />
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Filter size={14} color={T.primary} />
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
            {clientList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, overflow: "hidden" })}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
            <thead>
              <tr style={{ background: T.bg, borderBottom: `1px solid ${T.border}` }}>
                <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "23%" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Building2 size={14} color={T.primary} /> Client Name
                  </span>
                </th>
                <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "27%" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <UserCheck size={14} color={T.primary} /> Assigned Task & Member
                  </span>
                </th>
                <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "25%" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Inbox size={14} color={T.warn} /> Received
                  </span>
                </th>
                <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "25%" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Send size={14} color={T.good} /> Posting
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: 48, textAlign: "center", color: T.textFaint, fontSize: 13 }}>
                    Selected date ya filter ke liye koi task record nahi mila.
                  </td>
                </tr>
              ) : (
                visibleRows.map((task) => {
                  const taskId = getTaskId(task);
                  const stage = getEffectiveStage(task);
                  const isReceivedReady = stage === "received";
                  const isPosted = stage === "posting";
                  const dueDisplay =
                    task.dueDate || task.createdDate || (task.createdAt ? task.createdAt.slice(0, 10) : "N/A");
                  const isCarryOver =
                    stage === "assigned" && dueDisplay !== "N/A" && dueDisplay < todayStr;
                  const completedDisplay = getTaskCompletionDate(task);
                  const postedDisplay = task.postedDate || completedDisplay;

                  return (
                    <tr
                      key={taskId}
                      style={{
                        borderBottom: `1px solid ${T.border}`,
                        background: T.surface,
                        verticalAlign: "middle",
                      }}
                    >
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 10,
                              background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
                              color: "#fff",
                              fontFamily: displayFont,
                              fontWeight: 700,
                              fontSize: 14,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            {getInitialLetter(task.clientName)}
                          </div>
                          <div>
                            <div style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 14, color: T.text }}>
                              {task.clientName || "General Client"}
                            </div>
                            <div style={{ fontFamily: monoFont, fontSize: 10.5, color: isCarryOver ? T.warn : T.textFaint }}>
                              Due: {dueDisplay} {isCarryOver ? "• Pending" : ""} • {task.id || taskId?.slice(-6)}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: T.text, marginBottom: 4 }}>
                          {task.title}
                        </div>
                        {task.description && (
                          <div style={{ fontSize: 11.5, color: T.textSoft, marginBottom: 6, whiteSpace: "pre-wrap" }}>
                            {task.description}
                          </div>
                        )}
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: T.primary,
                            background: T.bg,
                            border: `1px solid ${T.border}`,
                            padding: "3px 9px",
                            borderRadius: 999,
                          }}
                        >
                          Assigned: {task.assignedToName}
                        </span>
                      </td>

                      <td style={{ padding: "14px 16px" }}>
                        {stage === "assigned" ? (
                          <span
                            style={{
                              display: "inline-block",
                              fontFamily: monoFont,
                              fontSize: 11,
                              fontWeight: 700,
                              color: isCarryOver ? T.warn : T.textFaint,
                              background: isCarryOver ? T.warnSoft : T.bg,
                              border: `1px solid ${isCarryOver ? T.warn : T.border}`,
                              padding: "5px 12px",
                              borderRadius: 999,
                            }}
                          >
                            {isCarryOver ? "Carry-over Pending" : "Pending"} ({task.status === "ongoing" ? "Ongoing" : "Assigned"})
                          </span>
                        ) : isReceivedReady ? (
                          <div
                            draggable
                            onDragStart={(e) => handleDragStart(e, taskId)}
                            onDragEnd={() => {
                              setDraggedTaskId(null);
                              setDragOverZone(null);
                            }}
                            style={{
                              background: T.warnSoft,
                              border: `1.5px solid ${T.warn}`,
                              borderRadius: 10,
                              padding: "9px 11px",
                              cursor: "grab",
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, color: T.text }}>
                                <GripVertical size={13} color={T.warn} /> Ready to Post
                              </span>
                              <button
                                type="button"
                                onClick={() => markAsPosted(taskId)}
                                style={{
                                  border: "none",
                                  background: T.good,
                                  color: "#fff",
                                  borderRadius: 6,
                                  padding: "4px 9px",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                }}
                              >
                                Post <ArrowRight size={11} />
                              </button>
                            </div>
                            <div style={{ fontSize: 11, color: T.textSoft }}>
                              Done by: <b>{task.movedByName || task.assignedToName}</b>
                            </div>
                            {completedDisplay && (
                              <div style={{ fontFamily: monoFont, fontSize: 10, color: T.textSoft }}>
                                Completed: <b>{completedDisplay}</b>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                                fontFamily: monoFont,
                                fontSize: 11,
                                fontWeight: 700,
                                color: T.good,
                                background: T.goodSoft,
                                padding: "5px 11px",
                                borderRadius: 999,
                                width: "fit-content",
                              }}
                            >
                              Received ✓
                            </span>
                            {completedDisplay && (
                              <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint }}>
                                Completed: {completedDisplay}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td
                        onDragOver={(e) => {
                          if (!isReceivedReady) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dragOverZone !== taskId) setDragOverZone(taskId);
                        }}
                        onDragLeave={() => setDragOverZone(null)}
                        onDrop={(e) => {
                          if (!isReceivedReady) return;
                          handleDropOnPosting(e);
                        }}
                        style={{ padding: "14px 16px" }}
                      >
                        {!isPosted ? (
                          <div
                            style={{
                              border: `1.5px dashed ${
                                dragOverZone === taskId
                                  ? T.good
                                  : isReceivedReady
                                  ? T.good
                                  : T.border
                              }`,
                              background: dragOverZone === taskId ? T.goodSoft : T.bg,
                              borderRadius: 10,
                              padding: "10px 12px",
                              textAlign: "center",
                              fontFamily: monoFont,
                              fontSize: 11,
                              fontWeight: 700,
                              color: isReceivedReady ? T.good : T.textFaint,
                            }}
                          >
                            {isReceivedReady ? "Drag & Drop Here to Post" : "Pending"}
                          </div>
                        ) : (
                          <div
                            style={{
                              background: T.goodSoft,
                              border: `1px solid ${T.good}`,
                              borderRadius: 10,
                              padding: "9px 11px",
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                              <div>
                                <div style={{ fontSize: 12, fontWeight: 700, color: T.good }}>
                                  Posted Live ✓
                                </div>
                                {postedDisplay && (
                                  <div style={{ fontFamily: monoFont, fontSize: 10, color: T.textSoft }}>
                                    Date: {postedDisplay}
                                  </div>
                                )}
                              </div>

                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <button
                                  type="button"
                                  title="Tap to see who posted"
                                  onClick={() =>
                                    setActivePosterPopup((prev) =>
                                      prev && getTaskId(prev) === taskId ? null : task
                                    )
                                  }
                                  style={{
                                    width: 26,
                                    height: 26,
                                    borderRadius: "50%",
                                    border: "none",
                                    background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
                                    color: "#fff",
                                    fontFamily: displayFont,
                                    fontWeight: 700,
                                    fontSize: 12,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  {getInitialLetter(task.postedByName || task.assignedToName)}
                                </button>

                                <button
                                  type="button"
                                  title="Undo posting"
                                  onClick={() => revertToReceived(taskId)}
                                  style={{
                                    width: 24,
                                    height: 24,
                                    borderRadius: 6,
                                    border: `1px solid ${T.border}`,
                                    background: T.surface,
                                    color: T.textSoft,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <RotateCcw size={12} />
                                </button>
                              </div>
                            </div>

                            {activePosterPopup && getTaskId(activePosterPopup) === taskId && (
                              <div
                                style={{
                                  background: T.surface,
                                  border: `1px solid ${T.primary}`,
                                  borderRadius: 8,
                                  padding: "6px 9px",
                                  fontSize: 11,
                                  color: T.text,
                                  display: "flex",
                                  alignItems: "flex-start",
                                  justifyContent: "space-between",
                                  gap: 6,
                                }}
                              >
                                <div>
                                  <div>
                                    Posted by:{" "}
                                    <b style={{ color: T.primary }}>
                                      {task.postedByName || task.assignedToName}
                                    </b>
                                  </div>
                                  {task.postedAt && (
                                    <div style={{ fontFamily: monoFont, fontSize: 9.5, color: T.textFaint }}>
                                      {task.postedAt}
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActivePosterPopup(null)}
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    cursor: "pointer",
                                    color: T.textFaint,
                                    padding: 0,
                                  }}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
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
// import {
//   Building2,
//   UserCheck,
//   Inbox,
//   Send,
//   GripVertical,
//   ArrowRight,
//   X,
//   Calendar,
//   Filter,
//   CheckCircle2,
//   Clock,
//   Layers,
//   RotateCcw,
//   RefreshCw,
// } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
// import { apiRequest } from "../api";
// import {
//   loadSavedTasks,
//   saveTasksToStorage,
//   getLocalDateStr,
//   fetchTasksFromApi,
//   getTaskId,
// } from "./TaskManagerPage";

// const getInitialLetter = (name) => {
//   const clean = String(name || "").trim();
//   return clean ? clean.charAt(0).toUpperCase() : "U";
// };

// const getEffectiveStage = (task) => {
//   if (task.postingStage === "posting") return "posting";
//   if (task.status === "done" || task.postingStage === "received") return "received";
//   return "assigned";
// };

// export default function SocialMediaPostingPage({ currentUser, searchQuery = "" }) {
//   const [tasks, setTasks] = useState(loadSavedTasks);
//   const [loadingTasks, setLoadingTasks] = useState(false);
//   const [draggedTaskId, setDraggedTaskId] = useState(null);
//   const [dragOverZone, setDragOverZone] = useState(null);
//   const [activePosterPopup, setActivePosterPopup] = useState(null);

//   const [dateFilterMode, setDateFilterMode] = useState("all");
//   const [customFilterDate, setCustomFilterDate] = useState(getLocalDateStr(0));
//   const [clientFilter, setClientFilter] = useState("ALL");
//   const [stageFilter, setStageFilter] = useState("ALL");

//   const actorName = currentUser?.name || currentUser?.email || "User";
//   const actorEmail = (currentUser?.email || "").toLowerCase();
//   const actorRole = currentUser?.role || "Employee";

//   const loadTasks = useCallback(async () => {
//     try {
//       setLoadingTasks(true);
//       const list = await fetchTasksFromApi();
//       setTasks(list);
//       saveTasksToStorage(list);
//     } catch {
//       setTasks(loadSavedTasks());
//     } finally {
//       setLoadingTasks(false);
//     }
//   }, []);

//   useEffect(() => {
//     loadTasks();
//   }, [loadTasks]);

//   useEffect(() => {
//     const syncTasks = () => {
//       setTasks(loadSavedTasks());
//     };
//     window.addEventListener("storage", syncTasks);
//     window.addEventListener("dw_tasks_updated", syncTasks);
//     return () => {
//       window.removeEventListener("storage", syncTasks);
//       window.removeEventListener("dw_tasks_updated", syncTasks);
//     };
//   }, []);

//   const markAsPosted = async (taskId) => {
//     const target = tasks.find((t) => getTaskId(t) === taskId);
//     if (!target || getEffectiveStage(target) !== "received") return;

//     const updatedFields = {
//       status: "done",
//       postingStage: "posting",
//       postedByName: actorName,
//       postedByEmail: actorEmail,
//       postedByRole: actorRole,
//       postedAt: new Date().toLocaleString("en-IN"),
//     };

//     setTasks((prev) => {
//       const updated = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
//       saveTasksToStorage(updated);
//       return updated;
//     });
//     setActivePosterPopup(null);

//     if (target._id) {
//       try {
//         const res = await apiRequest(`/tasks/${target._id}`, "PUT", updatedFields);
//         if (res?.task) {
//           setTasks((prev) => {
//             const next = prev.map((t) => (getTaskId(t) === taskId ? res.task : t));
//             saveTasksToStorage(next);
//             return next;
//           });
//         }
//       } catch {
//         // local state already updated
//       }
//     }
//   };

//   const revertToReceived = async (taskId) => {
//     const target = tasks.find((t) => getTaskId(t) === taskId);
//     if (!target) return;

//     const updatedFields = {
//       postingStage: "received",
//       postedByName: "",
//       postedByEmail: "",
//       postedByRole: "",
//       postedAt: "",
//     };

//     setTasks((prev) => {
//       const updated = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
//       saveTasksToStorage(updated);
//       return updated;
//     });
//     setActivePosterPopup(null);

//     if (target._id) {
//       try {
//         const res = await apiRequest(`/tasks/${target._id}`, "PUT", updatedFields);
//         if (res?.task) {
//           setTasks((prev) => {
//             const next = prev.map((t) => (getTaskId(t) === taskId ? res.task : t));
//             saveTasksToStorage(next);
//             return next;
//           });
//         }
//       } catch {
//         // local state already updated
//       }
//     }
//   };

//   const handleDragStart = (e, taskId) => {
//     setDraggedTaskId(taskId);
//     e.dataTransfer.setData("text/plain", taskId);
//     e.dataTransfer.effectAllowed = "move";
//   };

//   const handleDropOnPosting = (e) => {
//     e.preventDefault();
//     const idFromTransfer = e.dataTransfer.getData("text/plain");
//     const targetId = idFromTransfer || draggedTaskId;
//     if (targetId) {
//       markAsPosted(targetId);
//     }
//     setDraggedTaskId(null);
//     setDragOverZone(null);
//   };

//   const todayStr = getLocalDateStr(0);
//   const yesterdayStr = getLocalDateStr(-1);

//   const clientList = useMemo(() => {
//     const set = new Set();
//     tasks.forEach((t) => {
//       if (t.clientName) set.add(t.clientName);
//     });
//     return Array.from(set);
//   }, [tasks]);

//   const dateFilteredTasks = useMemo(() => {
//     return tasks.filter((t) => {
//       const taskDate = t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
//       if (dateFilterMode === "today" && taskDate !== todayStr) return false;
//       if (dateFilterMode === "yesterday" && taskDate !== yesterdayStr) return false;
//       if (dateFilterMode === "custom" && customFilterDate && taskDate !== customFilterDate) {
//         return false;
//       }
//       if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) {
//         return false;
//       }
//       const q = searchQuery.trim().toLowerCase();
//       if (!q) return true;
//       return (
//         (t.clientName || "").toLowerCase().includes(q) ||
//         (t.title || "").toLowerCase().includes(q) ||
//         (t.assignedToName || "").toLowerCase().includes(q) ||
//         (t.postedByName || "").toLowerCase().includes(q)
//       );
//     });
//   }, [tasks, dateFilterMode, todayStr, yesterdayStr, customFilterDate, clientFilter, searchQuery]);

//   const stats = useMemo(() => {
//     let assignedCount = 0;
//     let receivedCount = 0;
//     let postingCount = 0;
//     dateFilteredTasks.forEach((t) => {
//       const st = getEffectiveStage(t);
//       if (st === "assigned") assignedCount += 1;
//       else if (st === "received") receivedCount += 1;
//       else if (st === "posting") postingCount += 1;
//     });
//     return {
//       total: dateFilteredTasks.length,
//       assigned: assignedCount,
//       received: receivedCount,
//       posting: postingCount,
//     };
//   }, [dateFilteredTasks]);

//   const visibleRows = useMemo(() => {
//     if (stageFilter === "ALL") return dateFilteredTasks;
//     return dateFilteredTasks.filter((t) => getEffectiveStage(t) === stageFilter);
//   }, [dateFilteredTasks, stageFilter]);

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
//           title="Social Media Posting Tracker"
//           subtitle="Date-wise client tasks track karein — Task Board par Done hote hi Received me aayega, phir drag & drop se Posting karein"
//         />
//         <button
//           type="button"
//           onClick={loadTasks}
//           style={{
//             ...primaryBtn,
//             background: T.surface,
//             color: T.text,
//             border: `1px solid ${T.border}`,
//             display: "flex",
//             alignItems: "center",
//             gap: 6,
//           }}
//         >
//           <RefreshCw size={14} /> {loadingTasks ? "Syncing..." : "Sync Tasks"}
//         </button>
//       </div>

//       <div
//         style={{
//           display: "grid",
//           gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
//           gap: 14,
//           marginBottom: 18,
//         }}
//       >
//         {[
//           {
//             key: "ALL",
//             label: "Total Client Tasks",
//             value: stats.total,
//             sub: "Filtered view",
//             color: T.primary,
//             soft: T.bg,
//             Icon: Layers,
//           },
//           {
//             key: "assigned",
//             label: "In Progress / Assigned",
//             value: stats.assigned,
//             sub: "Working on Task Board",
//             color: T.accent || T.primary,
//             soft: T.bg,
//             Icon: Clock,
//           },
//           {
//             key: "received",
//             label: "Received (Ready to Post)",
//             value: stats.received,
//             sub: "Done on Task Board",
//             color: T.warn,
//             soft: T.warnSoft,
//             Icon: Inbox,
//           },
//           {
//             key: "posting",
//             label: "Posted Live",
//             value: stats.posting,
//             sub: "Completed posting",
//             color: T.good,
//             soft: T.goodSoft,
//             Icon: CheckCircle2,
//           },
//         ].map((item) => {
//           const KpiIcon = item.Icon;
//           const active = stageFilter === item.key;
//           return (
//             <div
//               key={item.key}
//               onClick={() => setStageFilter(item.key)}
//               style={cardStyle({
//                 padding: "14px 16px",
//                 cursor: "pointer",
//                 border: active ? `1.5px solid ${item.color}` : `1px solid ${T.border}`,
//                 display: "flex",
//                 alignItems: "center",
//                 justifyContent: "space-between",
//                 gap: 10,
//               })}
//             >
//               <div>
//                 <div style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>{item.label}</div>
//                 <div style={{ fontFamily: displayFont, fontSize: 24, fontWeight: 700, color: T.text, margin: "2px 0" }}>
//                   {item.value < 10 ? `0${item.value}` : item.value}
//                 </div>
//                 <div style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint }}>{item.sub}</div>
//               </div>
//               <div
//                 style={{
//                   width: 38,
//                   height: 38,
//                   borderRadius: 11,
//                   background: item.soft,
//                   display: "flex",
//                   alignItems: "center",
//                   justifyContent: "center",
//                   flexShrink: 0,
//                 }}
//               >
//                 <KpiIcon size={18} color={item.color} />
//               </div>
//             </div>
//           );
//         })}
//       </div>

//       <div
//         style={cardStyle({
//           padding: "12px 16px",
//           marginBottom: 18,
//           border: `1px solid ${T.border}`,
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           flexWrap: "wrap",
//           gap: 10,
//         })}
//       >
//         <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
//           <span
//             style={{
//               display: "inline-flex",
//               alignItems: "center",
//               gap: 5,
//               fontSize: 12,
//               fontWeight: 700,
//               color: T.textSoft,
//               marginRight: 4,
//             }}
//           >
//             <Calendar size={14} color={T.primary} /> Check Date:
//           </span>
//           {[
//             { id: "all", label: "All Dates" },
//             { id: "today", label: `Today (${todayStr})` },
//             { id: "yesterday", label: `Kal / Yesterday (${yesterdayStr})` },
//             { id: "custom", label: "Select Date" },
//           ].map((btn) => (
//             <button
//               key={btn.id}
//               type="button"
//               onClick={() => setDateFilterMode(btn.id)}
//               style={{
//                 padding: "6px 11px",
//                 borderRadius: 8,
//                 border: `1px solid ${dateFilterMode === btn.id ? T.primary : T.border}`,
//                 background: dateFilterMode === btn.id ? T.primary : T.bg,
//                 color: dateFilterMode === btn.id ? "#fff" : T.textSoft,
//                 fontSize: 12,
//                 fontWeight: 600,
//                 cursor: "pointer",
//               }}
//             >
//               {btn.label}
//             </button>
//           ))}
//           {dateFilterMode === "custom" && (
//             <input
//               type="date"
//               value={customFilterDate}
//               onChange={(e) => setCustomFilterDate(e.target.value)}
//               style={{
//                 padding: "5px 10px",
//                 borderRadius: 8,
//                 border: `1px solid ${T.primary}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontSize: 12,
//               }}
//             />
//           )}
//         </div>

//         <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//           <Filter size={14} color={T.primary} />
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
//             {clientList.map((c) => (
//               <option key={c} value={c}>
//                 {c}
//               </option>
//             ))}
//           </select>
//         </div>
//       </div>

//       <div style={cardStyle({ padding: 0, border: `1px solid ${T.border}`, overflow: "hidden" })}>
//         <div style={{ overflowX: "auto" }}>
//           <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
//             <thead>
//               <tr style={{ background: T.bg, borderBottom: `1px solid ${T.border}` }}>
//                 <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "23%" }}>
//                   <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
//                     <Building2 size={14} color={T.primary} /> Client Name
//                   </span>
//                 </th>
//                 <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "27%" }}>
//                   <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
//                     <UserCheck size={14} color={T.primary} /> Assigned Task & Member
//                   </span>
//                 </th>
//                 <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "25%" }}>
//                   <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
//                     <Inbox size={14} color={T.warn} /> Received
//                   </span>
//                 </th>
//                 <th style={{ textAlign: "left", padding: "13px 16px", fontFamily: displayFont, fontSize: 12.5, fontWeight: 700, color: T.text, width: "25%" }}>
//                   <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
//                     <Send size={14} color={T.good} /> Posting
//                   </span>
//                 </th>
//               </tr>
//             </thead>
//             <tbody>
//               {visibleRows.length === 0 ? (
//                 <tr>
//                   <td colSpan={4} style={{ padding: 48, textAlign: "center", color: T.textFaint, fontSize: 13 }}>
//                     Selected date ya filter ke liye koi task record nahi mila.
//                   </td>
//                 </tr>
//               ) : (
//                 visibleRows.map((task) => {
//                   const taskId = getTaskId(task);
//                   const stage = getEffectiveStage(task);
//                   const isReceivedReady = stage === "received";
//                   const isPosted = stage === "posting";
//                   const createdDisplay =
//                     task.createdDate || (task.createdAt ? task.createdAt.slice(0, 10) : "N/A");

//                   return (
//                     <tr
//                       key={taskId}
//                       style={{
//                         borderBottom: `1px solid ${T.border}`,
//                         background: T.surface,
//                         verticalAlign: "middle",
//                       }}
//                     >
//                       <td style={{ padding: "14px 16px" }}>
//                         <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
//                           <div
//                             style={{
//                               width: 36,
//                               height: 36,
//                               borderRadius: 10,
//                               background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
//                               color: "#fff",
//                               fontFamily: displayFont,
//                               fontWeight: 700,
//                               fontSize: 14,
//                               display: "flex",
//                               alignItems: "center",
//                               justifyContent: "center",
//                               flexShrink: 0,
//                             }}
//                           >
//                             {getInitialLetter(task.clientName)}
//                           </div>
//                           <div>
//                             <div style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 14, color: T.text }}>
//                               {task.clientName || "General Client"}
//                             </div>
//                             <div style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint }}>
//                               {createdDisplay} • {task.id || taskId?.slice(-6)}
//                             </div>
//                           </div>
//                         </div>
//                       </td>

//                       <td style={{ padding: "14px 16px" }}>
//                         <div style={{ fontWeight: 700, fontSize: 13, color: T.text, marginBottom: 4 }}>
//                           {task.title}
//                         </div>
//                         {task.description && (
//                           <div style={{ fontSize: 11.5, color: T.textSoft, marginBottom: 6 }}>
//                             {task.description}
//                           </div>
//                         )}
//                         <span
//                           style={{
//                             display: "inline-flex",
//                             alignItems: "center",
//                             gap: 5,
//                             fontSize: 11.5,
//                             fontWeight: 600,
//                             color: T.primary,
//                             background: T.bg,
//                             border: `1px solid ${T.border}`,
//                             padding: "3px 9px",
//                             borderRadius: 999,
//                           }}
//                         >
//                           Assigned: {task.assignedToName}
//                         </span>
//                       </td>

//                       <td style={{ padding: "14px 16px" }}>
//                         {stage === "assigned" ? (
//                           <span
//                             style={{
//                               display: "inline-block",
//                               fontFamily: monoFont,
//                               fontSize: 11,
//                               fontWeight: 700,
//                               color: T.textFaint,
//                               background: T.bg,
//                               border: `1px solid ${T.border}`,
//                               padding: "5px 12px",
//                               borderRadius: 999,
//                             }}
//                           >
//                             Pending ({task.status === "ongoing" ? "Ongoing" : "Assigned"})
//                           </span>
//                         ) : isReceivedReady ? (
//                           <div
//                             draggable
//                             onDragStart={(e) => handleDragStart(e, taskId)}
//                             onDragEnd={() => {
//                               setDraggedTaskId(null);
//                               setDragOverZone(null);
//                             }}
//                             style={{
//                               background: T.warnSoft,
//                               border: `1.5px solid ${T.warn}`,
//                               borderRadius: 10,
//                               padding: "9px 11px",
//                               cursor: "grab",
//                               display: "flex",
//                               flexDirection: "column",
//                               gap: 6,
//                             }}
//                           >
//                             <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
//                               <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, color: T.text }}>
//                                 <GripVertical size={13} color={T.warn} /> Ready to Post
//                               </span>
//                               <button
//                                 type="button"
//                                 onClick={() => markAsPosted(taskId)}
//                                 style={{
//                                   border: "none",
//                                   background: T.good,
//                                   color: "#fff",
//                                   borderRadius: 6,
//                                   padding: "4px 9px",
//                                   fontSize: 11,
//                                   fontWeight: 700,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   gap: 3,
//                                 }}
//                               >
//                                 Post <ArrowRight size={11} />
//                               </button>
//                             </div>
//                             <div style={{ fontSize: 11, color: T.textSoft }}>
//                               Done by: <b>{task.movedByName || task.assignedToName}</b>
//                             </div>
//                           </div>
//                         ) : (
//                           <span
//                             style={{
//                               display: "inline-flex",
//                               alignItems: "center",
//                               gap: 5,
//                               fontFamily: monoFont,
//                               fontSize: 11,
//                               fontWeight: 700,
//                               color: T.good,
//                               background: T.goodSoft,
//                               padding: "5px 11px",
//                               borderRadius: 999,
//                             }}
//                           >
//                             Received ✓
//                           </span>
//                         )}
//                       </td>

//                       <td
//                         onDragOver={(e) => {
//                           if (!isReceivedReady) return;
//                           e.preventDefault();
//                           e.dataTransfer.dropEffect = "move";
//                           if (dragOverZone !== taskId) setDragOverZone(taskId);
//                         }}
//                         onDragLeave={() => setDragOverZone(null)}
//                         onDrop={(e) => {
//                           if (!isReceivedReady) return;
//                           handleDropOnPosting(e);
//                         }}
//                         style={{ padding: "14px 16px" }}
//                       >
//                         {!isPosted ? (
//                           <div
//                             style={{
//                               border: `1.5px dashed ${
//                                 dragOverZone === taskId
//                                   ? T.good
//                                   : isReceivedReady
//                                   ? T.good
//                                   : T.border
//                               }`,
//                               background: dragOverZone === taskId ? T.goodSoft : T.bg,
//                               borderRadius: 10,
//                               padding: "10px 12px",
//                               textAlign: "center",
//                               fontFamily: monoFont,
//                               fontSize: 11,
//                               fontWeight: 700,
//                               color: isReceivedReady ? T.good : T.textFaint,
//                             }}
//                           >
//                             {isReceivedReady ? "Drag & Drop Here to Post" : "Pending"}
//                           </div>
//                         ) : (
//                           <div
//                             style={{
//                               background: T.goodSoft,
//                               border: `1px solid ${T.good}`,
//                               borderRadius: 10,
//                               padding: "9px 11px",
//                               display: "flex",
//                               flexDirection: "column",
//                               gap: 6,
//                             }}
//                           >
//                             <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
//                               <span style={{ fontSize: 12, fontWeight: 700, color: T.good }}>
//                                 Posted Live ✓
//                               </span>

//                               <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                                 <button
//                                   type="button"
//                                   title="Tap to see who posted"
//                                   onClick={() =>
//                                     setActivePosterPopup((prev) =>
//                                       prev && getTaskId(prev) === taskId ? null : task
//                                     )
//                                   }
//                                   style={{
//                                     width: 26,
//                                     height: 26,
//                                     borderRadius: "50%",
//                                     border: "none",
//                                     background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
//                                     color: "#fff",
//                                     fontFamily: displayFont,
//                                     fontWeight: 700,
//                                     fontSize: 12,
//                                     cursor: "pointer",
//                                     display: "inline-flex",
//                                     alignItems: "center",
//                                     justifyContent: "center",
//                                   }}
//                                 >
//                                   {getInitialLetter(task.postedByName || task.assignedToName)}
//                                 </button>

//                                 <button
//                                   type="button"
//                                   title="Undo posting"
//                                   onClick={() => revertToReceived(taskId)}
//                                   style={{
//                                     width: 24,
//                                     height: 24,
//                                     borderRadius: 6,
//                                     border: `1px solid ${T.border}`,
//                                     background: T.surface,
//                                     color: T.textSoft,
//                                     cursor: "pointer",
//                                     display: "inline-flex",
//                                     alignItems: "center",
//                                     justifyContent: "center",
//                                   }}
//                                 >
//                                   <RotateCcw size={12} />
//                                 </button>
//                               </div>
//                             </div>

//                             {activePosterPopup && getTaskId(activePosterPopup) === taskId && (
//                               <div
//                                 style={{
//                                   background: T.surface,
//                                   border: `1px solid ${T.primary}`,
//                                   borderRadius: 8,
//                                   padding: "6px 9px",
//                                   fontSize: 11,
//                                   color: T.text,
//                                   display: "flex",
//                                   alignItems: "flex-start",
//                                   justifyContent: "space-between",
//                                   gap: 6,
//                                 }}
//                               >
//                                 <div>
//                                   <div>
//                                     Posted by:{" "}
//                                     <b style={{ color: T.primary }}>
//                                       {task.postedByName || task.assignedToName}
//                                     </b>
//                                   </div>
//                                   {task.postedAt && (
//                                     <div style={{ fontFamily: monoFont, fontSize: 9.5, color: T.textFaint }}>
//                                       {task.postedAt}
//                                     </div>
//                                   )}
//                                 </div>
//                                 <button
//                                   type="button"
//                                   onClick={() => setActivePosterPopup(null)}
//                                   style={{
//                                     background: "transparent",
//                                     border: "none",
//                                     cursor: "pointer",
//                                     color: T.textFaint,
//                                     padding: 0,
//                                   }}
//                                 >
//                                   <X size={12} />
//                                 </button>
//                               </div>
//                             )}
//                           </div>
//                         )}
//                       </td>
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