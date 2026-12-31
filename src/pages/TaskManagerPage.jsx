import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  GripVertical,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ListTodo,
  UserCheck,
  RefreshCw,
  X,
  Building2,
  Pencil,
  Trash2,
  Calendar,
  Filter,
} from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
import { apiRequest } from "../api";

export const TASKS_STORAGE_KEY = "dw_crm_tasks_board_v1";
const MAX_EDIT_REASONS = 5;

const DEFAULT_CLIENTS = [
  "DR.Rajendra Bansal",
  "Vedoz",
  "Archerior",
  "Archana Hospital",
  "NIKKI'S PRIDE",
  "Nanuwala",
  "Mgckart",
  "Induli",
  "Tazafal",
  "Mittal",
  "TokuMoku",
  "Hayat",
  "Brother's Dhaba khatu",
  "Brother's Dhaba Kukas",
  "Jinee",
  "Brother's Dhaba Mahua",
  "Buffet house",
];

const COLUMNS = [
  { key: "assigned", title: "Assigned", Icon: ListTodo, accent: T.primary, soft: T.bg },
  { key: "ongoing", title: "Ongoing", Icon: Clock, accent: T.warn, soft: T.warnSoft },
  { key: "done", title: "Done", Icon: CheckCircle2, accent: T.good, soft: T.goodSoft },
];

const PRIORITY_STYLE = {
  High: { color: T.bad, bg: T.badSoft },
  Medium: { color: T.warn, bg: T.warnSoft },
  Low: { color: T.primary, bg: T.bg },
};

export const getTaskId = (task) => task?._id || task?.id;

const getInitialLetter = (name) => {
  const clean = String(name || "").trim();
  return clean ? clean.charAt(0).toUpperCase() : "U";
};

export const getLocalDateStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const getTaskCompletionDate = (task) => {
  if (task?.completedDate) return String(task.completedDate).slice(0, 10);
  if (task?.postedAt) {
    const parsed = new Date(task.postedAt);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  if (
    task?.movedAt &&
    (task?.status === "done" || task?.postingStage === "received" || task?.postingStage === "posting")
  ) {
    const parsed = new Date(task.movedAt);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  return task?.dueDate || task?.createdDate || (task?.createdAt ? task.createdAt.slice(0, 10) : "");
};

export const loadSavedTasks = () => {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveTasksToStorage = (tasks) => {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    window.dispatchEvent(new Event("dw_tasks_updated"));
  } catch {
    // ignore storage errors
  }
};

export const fetchTasksFromApi = async () => {
  const data = await apiRequest("/tasks");
  return Array.isArray(data) ? data : Array.isArray(data?.tasks) ? data.tasks : [];
};

export default function TaskManagerPage({ currentUser, searchQuery = "" }) {
  const [employees, setEmployees] = useState([]);
  const [loadingEmp, setLoadingEmp] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const [tasks, setTasks] = useState(loadSavedTasks);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState(() => getLocalDateStr(0));
  const [assigneeEmail, setAssigneeEmail] = useState("");
  const [selectedClientOption, setSelectedClientOption] = useState(DEFAULT_CLIENTS[0]);
  const [customClientName, setCustomClientName] = useState("");

  // Default "my": employee sees own tasks first; can switch to "all" in filter bar
  const [taskScope, setTaskScope] = useState("my");

  // Default today: shows today + previous incomplete tasks; hides future due dates
  const [dateFilterMode, setDateFilterMode] = useState("today");
  const [customFilterDate, setCustomFilterDate] = useState(getLocalDateStr(0));
  const [clientFilter, setClientFilter] = useState("ALL");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [dueDateFilter, setDueDateFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const [editingTask, setEditingTask] = useState(null);
  const [editClientMode, setEditClientMode] = useState("select");
  const [newReasonInput, setNewReasonInput] = useState("");

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [activeMoverPopup, setActiveMoverPopup] = useState(null);

  const actorName = currentUser?.name || currentUser?.email || "User";
  const actorEmail = (currentUser?.email || "").toLowerCase();
  const actorRole = currentUser?.role || "Employee";
  const isAdmin = String(actorRole).toLowerCase() === "admin";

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
    const syncFromStorage = () => {
      setTasks(loadSavedTasks());
    };
    window.addEventListener("storage", syncFromStorage);
    window.addEventListener("dw_tasks_updated", syncFromStorage);
    return () => {
      window.removeEventListener("storage", syncFromStorage);
      window.removeEventListener("dw_tasks_updated", syncFromStorage);
    };
  }, []);

  const fetchEmployees = useCallback(async () => {
    try {
      setLoadingEmp(true);
      const data = await apiRequest("/employees");
      const list = Array.isArray(data) ? data : [];
      setEmployees(list);
      if (list.length > 0 && !assigneeEmail) {
        setAssigneeEmail(list[0].email || list[0]._id || "");
      }
    } catch {
      setEmployees([]);
    } finally {
      setLoadingEmp(false);
    }
  }, [assigneeEmail]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  // Admin or "all" scope sees all tasks; default "my" shows employee's own tasks
  const userScopedTasks = useMemo(() => {
    if (isAdmin || taskScope === "all" || !actorEmail) return tasks;
    const cleanActorName = String(actorName || "").trim().toLowerCase();
    return tasks.filter((t) => {
      const assignedEmail = String(t.assignedToEmail || "").trim().toLowerCase();
      const createdEmail = String(t.createdByEmail || "").trim().toLowerCase();
      const assignedName = String(t.assignedToName || "").trim().toLowerCase();
      return (
        assignedEmail === actorEmail ||
        createdEmail === actorEmail ||
        (!assignedEmail && cleanActorName && assignedName === cleanActorName)
      );
    });
  }, [tasks, isAdmin, taskScope, actorEmail, actorName]);

  const clientOptions = useMemo(() => {
    const set = new Set(DEFAULT_CLIENTS);
    userScopedTasks.forEach((t) => {
      if (t.clientName && String(t.clientName).trim()) {
        set.add(String(t.clientName).trim());
      }
    });
    return Array.from(set);
  }, [userScopedTasks]);

  const employeeFilterOptions = useMemo(() => {
    const map = new Map();
    userScopedTasks.forEach((t) => {
      const label = String(t.assignedToName || t.assignedToEmail || "").trim();
      if (!label) return;
      const key = String(t.assignedToEmail || label).trim().toLowerCase();
      if (!map.has(key)) map.set(key, label);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [userScopedTasks]);

  const assigneeOptions = useMemo(() => {
    const map = new Map();

    if (currentUser?.email) {
      map.set(currentUser.email.toLowerCase(), {
        id: currentUser._id || currentUser.email,
        name: currentUser.name || currentUser.email,
        email: currentUser.email,
        role: currentUser.role || "User",
        department: currentUser.department || "",
      });
    }

    employees.forEach((emp) => {
      const key = (emp.email || emp._id || "").toLowerCase();
      if (!key) return;
      map.set(key, {
        id: emp._id || emp.email,
        name: emp.name || emp.email,
        email: emp.email || "",
        role: emp.designation || emp.role || "Employee",
        department: emp.department || "",
      });
    });

    return Array.from(map.values());
  }, [employees, currentUser]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const todayStr = getLocalDateStr(0);
    const finalDueDate = dueDate || todayStr;

    const finalClient =
      selectedClientOption === "__CUSTOM__"
        ? customClientName.trim() || "General Client"
        : selectedClientOption;

    const chosen =
      assigneeOptions.find(
        (opt) =>
          (opt.email && opt.email.toLowerCase() === assigneeEmail.toLowerCase()) ||
          String(opt.id) === String(assigneeEmail)
      ) ||
      assigneeOptions[0] || {
        name: actorName,
        email: actorEmail,
        role: actorRole,
      };

    const payload = {
      clientName: finalClient,
      title: title.trim(),
      description: description.trim(),
      editReasons: [],
      priority,
      dueDate: finalDueDate,
      createdDate: todayStr,
      completedDate: "",
      status: "assigned",
      postingStage: "assigned",
      assignedToName: chosen.name,
      assignedToEmail: chosen.email,
      assignedToRole: chosen.role,
      createdByName: actorName,
      createdByEmail: actorEmail,
    };

    try {
      const res = await apiRequest("/tasks", "POST", payload);
      const created = res?.task || { ...payload, id: `TSK-${Date.now().toString().slice(-6)}` };
      setTasks((prev) => {
        const next = [created, ...prev];
        saveTasksToStorage(next);
        return next;
      });
    } catch (err) {
      alert("Backend me task save nahi ho paya: " + err.message);
      const fallbackTask = {
        ...payload,
        id: `TSK-${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => {
        const next = [fallbackTask, ...prev];
        saveTasksToStorage(next);
        return next;
      });
    }

    setTitle("");
    setDescription("");
    setDueDate(todayStr);
    setPriority("Medium");
    if (selectedClientOption === "__CUSTOM__") {
      setSelectedClientOption(finalClient);
      setCustomClientName("");
    }
  };

  const moveTaskToStage = async (taskId, nextStage) => {
    const target = tasks.find((t) => getTaskId(t) === taskId);
    if (!target || target.status === nextStage) return;

    const shouldRecordMover = nextStage === "ongoing" || nextStage === "done";
    const nextPostingStage =
      nextStage === "done"
        ? target.postingStage === "posting"
          ? "posting"
          : "received"
        : "assigned";

    const todayDate = getLocalDateStr(0);
    const nextCompletedDate = nextStage === "done" ? target.completedDate || todayDate : "";

    const updatedFields = {
      status: nextStage,
      postingStage: nextPostingStage,
      completedDate: nextCompletedDate,
      movedByName: shouldRecordMover ? actorName : target.movedByName || "",
      movedByEmail: shouldRecordMover ? actorEmail : target.movedByEmail || "",
      movedByRole: shouldRecordMover ? actorRole : target.movedByRole || "",
      movedAt: shouldRecordMover ? new Date().toLocaleString("en-IN") : target.movedAt || "",
    };

    setTasks((prev) => {
      const next = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
      saveTasksToStorage(next);
      return next;
    });
    setActiveMoverPopup(null);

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

  const openEditModal = (task) => {
    const existsInOptions = clientOptions.includes(task.clientName);
    setEditClientMode(existsInOptions ? "select" : "custom");
    setNewReasonInput("");
    setEditingTask({
      ...task,
      editReasons: Array.isArray(task.editReasons) ? task.editReasons.slice(0, MAX_EDIT_REASONS) : [],
      _editId: getTaskId(task),
    });
  };

  const handleAddReasonInModal = () => {
    if (!editingTask) return;
    const trimmed = newReasonInput.trim();
    if (!trimmed) return;
    const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
    if (currentReasons.length >= MAX_EDIT_REASONS) return;

    const nextReasons = [
      ...currentReasons,
      {
        text: trimmed,
        addedBy: actorName,
        addedAt: new Date().toLocaleString("en-IN"),
      },
    ];
    setEditingTask({ ...editingTask, editReasons: nextReasons });
    setNewReasonInput("");
  };

  const handleRemoveReasonInModal = (idx) => {
    if (!editingTask) return;
    const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
    setEditingTask({
      ...editingTask,
      editReasons: currentReasons.filter((_, i) => i !== idx),
    });
  };

  const handleSaveEditedTask = async (e) => {
    e.preventDefault();
    if (!editingTask || !editingTask.title.trim()) return;

    const editId = editingTask._editId || getTaskId(editingTask);
    const chosenEmp = assigneeOptions.find(
      (opt) =>
        (opt.email && opt.email.toLowerCase() === (editingTask.assignedToEmail || "").toLowerCase()) ||
        opt.name === editingTask.assignedToName
    );

    const nextPostingStage =
      editingTask.status === "done"
        ? editingTask.postingStage === "posting"
          ? "posting"
          : "received"
        : "assigned";

    const nextCompletedDate =
      editingTask.status === "done" ? editingTask.completedDate || getLocalDateStr(0) : "";

    let finalReasons = Array.isArray(editingTask.editReasons)
      ? editingTask.editReasons.slice(0, MAX_EDIT_REASONS)
      : [];

    if (newReasonInput.trim() && finalReasons.length < MAX_EDIT_REASONS) {
      finalReasons = [
        ...finalReasons,
        {
          text: newReasonInput.trim(),
          addedBy: actorName,
          addedAt: new Date().toLocaleString("en-IN"),
        },
      ];
    }

    const updatedPayload = {
      clientName: (editingTask.clientName || "").trim() || "General Client",
      title: editingTask.title.trim(),
      description: (editingTask.description || "").trim(),
      editReasons: finalReasons,
      priority: editingTask.priority || "Medium",
      dueDate: editingTask.dueDate || "",
      completedDate: nextCompletedDate,
      status: editingTask.status,
      postingStage: nextPostingStage,
      assignedToName: chosenEmp ? chosenEmp.name : editingTask.assignedToName,
      assignedToEmail: chosenEmp ? chosenEmp.email : editingTask.assignedToEmail,
      assignedToRole: chosenEmp ? chosenEmp.role : editingTask.assignedToRole,
    };

    setTasks((prev) => {
      const next = prev.map((t) => (getTaskId(t) === editId ? { ...t, ...updatedPayload } : t));
      saveTasksToStorage(next);
      return next;
    });
    setEditingTask(null);
    setNewReasonInput("");

    if (editingTask._id) {
      try {
        const res = await apiRequest(`/tasks/${editingTask._id}`, "PUT", updatedPayload);
        if (res?.task) {
          setTasks((prev) => {
            const next = prev.map((t) => (getTaskId(t) === editId ? res.task : t));
            saveTasksToStorage(next);
            return next;
          });
        }
      } catch {
        // local state already updated
      }
    }
  };

  const handleDeleteTask = async (task) => {
    const taskId = getTaskId(task);
    if (!window.confirm(`Kya aap "${task.title}" task ko delete karna chahte hain?`)) return;

    setTasks((prev) => {
      const next = prev.filter((t) => getTaskId(t) !== taskId);
      saveTasksToStorage(next);
      return next;
    });
    if (activeMoverPopup && getTaskId(activeMoverPopup) === taskId) {
      setActiveMoverPopup(null);
    }

    if (task._id) {
      try {
        await apiRequest(`/tasks/${task._id}`, "DELETE");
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

  const handleDragOver = (e, colKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCol !== colKey) {
      setDragOverCol(colKey);
    }
  };

  const handleDrop = (e, colKey) => {
    e.preventDefault();
    const idFromTransfer = e.dataTransfer.getData("text/plain");
    const targetId = idFromTransfer || draggedTaskId;
    if (targetId) {
      moveTaskToStage(targetId, colKey);
    }
    setDraggedTaskId(null);
    setDragOverCol(null);
  };

  const todayStr = getLocalDateStr(0);
  const yesterdayStr = getLocalDateStr(-1);

  const filteredTasks = userScopedTasks.filter((t) => {
    const taskDueDate = t.dueDate || t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
    const completionDate = getTaskCompletionDate(t);
    const isDoneTask = t.status === "done";

    if (dateFilterMode === "today") {
      if (isDoneTask) {
        if (completionDate !== todayStr) return false;
      } else {
        if (!taskDueDate || taskDueDate > todayStr) return false;
      }
    } else if (dateFilterMode === "yesterday") {
      const target = isDoneTask ? completionDate : taskDueDate;
      if (target !== yesterdayStr) return false;
    } else if (dateFilterMode === "custom" && customFilterDate) {
      const target = isDoneTask ? completionDate : taskDueDate;
      if (target !== customFilterDate) return false;
    }

    if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) {
      return false;
    }

    if (employeeFilter !== "ALL") {
      const empKey = String(t.assignedToEmail || t.assignedToName || "").trim().toLowerCase();
      if (empKey !== employeeFilter) return false;
    }

    if (dueDateFilter && (t.dueDate || "") !== dueDateFilter) {
      return false;
    }

    if (priorityFilter !== "ALL" && (t.priority || "Medium") !== priorityFilter) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (t.title || "").toLowerCase().includes(q) ||
      (t.clientName || "").toLowerCase().includes(q) ||
      (t.description || "").toLowerCase().includes(q) ||
      (t.assignedToName || "").toLowerCase().includes(q) ||
      (t.movedByName || "").toLowerCase().includes(q)
    );
  });

  const modalReasons = Array.isArray(editingTask?.editReasons) ? editingTask.editReasons : [];
  const canAddMoreReasons = modalReasons.length < MAX_EDIT_REASONS;

  return (
    <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <PageHeader
          title="Task Board & Assignment"
          subtitle={
            isAdmin
              ? "Due date se tasks fetch hote hain — aaj ke + pending purane tasks (future hide)"
              : taskScope === "all"
              ? "All Tasks mode — sab employees ke tasks dikh rahe hain"
              : `Aapke tasks (${actorName}) — aaj ke + pending purane tasks`
          }
        />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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
          <button
            type="button"
            onClick={fetchEmployees}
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
            <RefreshCw size={14} /> {loadingEmp ? "Loading..." : "Refresh Employees"}
          </button>
        </div>
      </div>

      <section style={cardStyle({ padding: 20, marginBottom: 22, border: `1px solid ${T.border}` })}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <div>
            <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
              1. Create & Assign New Task
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
              Admin ya employee kisi bhi client ke liye task assign kar sakte hain
            </p>
          </div>
          <span
            style={{
              fontFamily: monoFont,
              fontSize: 11,
              color: T.primary,
              background: T.bg,
              border: `1px solid ${T.border}`,
              padding: "4px 10px",
              borderRadius: 999,
            }}
          >
            By: {actorName}
          </span>
        </div>

        <form
          onSubmit={handleCreateTask}
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name *</label>
            <select
              value={selectedClientOption}
              onChange={(e) => setSelectedClientOption(e.target.value)}
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${T.border}`,
                background: T.surface,
                color: T.text,
                fontFamily: bodyFont,
                fontSize: 13,
                outline: "none",
              }}
            >
              {clientOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__CUSTOM__">+ Custom Client Name...</option>
            </select>
            {selectedClientOption === "__CUSTOM__" && (
              <input
                type="text"
                required
                placeholder="Enter new client name..."
                value={customClientName}
                onChange={(e) => setCustomClientName(e.target.value)}
                style={{
                  marginTop: 4,
                  padding: "8px 11px",
                  borderRadius: 8,
                  border: `1px solid ${T.primary}`,
                  background: T.surface,
                  color: T.text,
                  fontFamily: bodyFont,
                  fontSize: 12.5,
                  outline: "none",
                }}
              />
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Reel edit & carousel design"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${T.border}`,
                background: T.surface,
                color: T.text,
                fontFamily: bodyFont,
                fontSize: 13,
                outline: "none",
              }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assign To (Employee)</label>
            <select
              value={assigneeEmail}
              onChange={(e) => setAssigneeEmail(e.target.value)}
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${T.border}`,
                background: T.surface,
                color: T.text,
                fontFamily: bodyFont,
                fontSize: 13,
                outline: "none",
              }}
            >
              {assigneeOptions.length === 0 ? (
                <option value={actorName}>{actorName}</option>
              ) : (
                assigneeOptions.map((emp) => (
                  <option key={emp.email || emp.id} value={emp.email || emp.id}>
                    {emp.name} {emp.department ? `(${emp.department})` : ""}
                  </option>
                ))
              )}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${T.border}`,
                background: T.surface,
                color: T.text,
                fontFamily: bodyFont,
                fontSize: 13,
                outline: "none",
              }}
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date *</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${T.border}`,
                background: T.surface,
                color: T.text,
                fontFamily: bodyFont,
                fontSize: 13,
                outline: "none",
              }}
            />
          </div>

          <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Details / Notes</label>
            <textarea
              rows={3}
              placeholder="Short instructions or deliverable details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${T.border}`,
                background: T.surface,
                color: T.text,
                fontFamily: bodyFont,
                fontSize: 13,
                outline: "none",
                resize: "vertical",
                minHeight: 76,
                lineHeight: 1.45,
              }}
            />
          </div>

          <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              style={{
                ...primaryBtn,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "10px 18px",
              }}
            >
              <Plus size={15} /> Create & Assign Task
            </button>
          </div>
        </form>
      </section>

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
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                fontSize: 12,
                fontWeight: 700,
                color: T.textSoft,
                marginRight: 2,
              }}
            >
              <Calendar size={14} color={T.primary} /> Schedule:
            </span>
            {[
              { id: "today", label: "Today (+ Pending)" },
              { id: "yesterday", label: "Yesterday (Kal)" },
              { id: "all", label: "All Dates" },
              { id: "custom", label: "Pick Date" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setDateFilterMode(btn.id)}
                style={{
                  padding: "5px 10px",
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
                  padding: "4px 9px",
                  borderRadius: 8,
                  border: `1px solid ${T.primary}`,
                  background: T.surface,
                  color: T.text,
                  fontSize: 12,
                }}
              />
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Filter size={14} color={T.primary} />

            {!isAdmin && (
              <select
                value={taskScope}
                onChange={(e) => {
                  setTaskScope(e.target.value);
                  setEmployeeFilter("ALL");
                }}
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: `1.5px solid ${T.primary}`,
                  background: taskScope === "my" ? "#EFF6FF" : T.bg,
                  color: T.primary,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <option value="my">My Tasks ({actorName})</option>
                <option value="all">All Tasks (Sabke)</option>
              </select>
            )}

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
              <option value="ALL">All Clients ({userScopedTasks.length})</option>
              {clientOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {(isAdmin || taskScope === "all") && (
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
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
                <option value="ALL">All Employees</option>
                {employeeFilterOptions.map((emp) => (
                  <option key={emp.value} value={emp.value}>
                    {emp.label}
                  </option>
                ))}
              </select>
            )}

            {/* <input
              type="date"
              title="Filter by Due Date"
              value={dueDateFilter}
              onChange={(e) => setDueDateFilter(e.target.value)}
              style={{
                padding: "5px 9px",
                borderRadius: 8,
                border: `1px solid ${dueDateFilter ? T.primary : T.border}`,
                background: T.bg,
                color: T.text,
                fontSize: 12,
                fontWeight: 600,
              }}
            /> */}

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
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
              <option value="ALL">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {(taskScope !== "my" ||
          dateFilterMode !== "today" ||
          clientFilter !== "ALL" ||
          employeeFilter !== "ALL" ||
          dueDateFilter ||
          priorityFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setTaskScope("my");
              setDateFilterMode("today");
              setClientFilter("ALL");
              setEmployeeFilter("ALL");
              setDueDateFilter("");
              setPriorityFilter("ALL");
            }}
            style={{
              padding: "5px 10px",
              borderRadius: 8,
              border: `1px solid ${T.border}`,
              background: T.surface,
              color: T.textSoft,
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        )}
      </div>

      <section>
        <div style={{ marginBottom: 12 }}>
          <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
            2. Task Status Board (Assigned • Ongoing • Done)
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
            Drag & drop se status badlein, pencil icon se edit karein, aur done hone par Social Media Posting page me automatically sync hoga.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            gap: 16,
            alignItems: "start",
          }}
        >
          {COLUMNS.map((col) => {
            const ColIcon = col.Icon;
            const colTasks = filteredTasks.filter((t) => t.status === col.key);
            const isOver = dragOverCol === col.key;

            return (
              <div
                key={col.key}
                onDragOver={(e) => handleDragOver(e, col.key)}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => handleDrop(e, col.key)}
                style={cardStyle({
                  padding: 14,
                  minHeight: 360,
                  background: isOver ? T.bg : T.surface,
                  border: `1.5px dashed ${isOver ? col.accent : T.border}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                })}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingBottom: 10,
                    borderBottom: `1px solid ${T.border}`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        background: col.soft,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ColIcon size={15} color={col.accent} />
                    </div>
                    <span style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 14.5, color: T.text }}>
                      {col.title}
                    </span>
                  </div>

                  <span
                    style={{
                      fontFamily: monoFont,
                      fontSize: 11,
                      fontWeight: 700,
                      color: col.accent,
                      background: col.soft,
                      padding: "2px 9px",
                      borderRadius: 999,
                    }}
                  >
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: T.textFaint,
                      fontSize: 12.5,
                      padding: "32px 12px",
                      textAlign: "center",
                    }}
                  >
                    {col.key === "assigned"
                      ? "Is filter me koi assigned task nahi hai."
                      : `${col.title} me task drop karein.`}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {colTasks.map((task) => {
                      const taskId = getTaskId(task);
                      const pStyle = PRIORITY_STYLE[task.priority] || PRIORITY_STYLE.Medium;
                      const showMoverBadge =
                        (task.status === "ongoing" || task.status === "done") && task.movedByName;
                      const dueDisplay =
                        task.dueDate || task.createdDate || (task.createdAt ? task.createdAt.slice(0, 10) : "");
                      const completedDisplay = getTaskCompletionDate(task);
                      const isCarryOver =
                        task.status !== "done" && dueDisplay && dueDisplay < todayStr;
                      const reasons = Array.isArray(task.editReasons) ? task.editReasons : [];

                      return (
                        <div
                          key={taskId}
                          draggable
                          onDragStart={(e) => handleDragStart(e, taskId)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverCol(null);
                          }}
                          style={{
                            background: T.bg,
                            border: `1px solid ${isCarryOver ? T.warn : T.border}`,
                            borderRadius: 12,
                            padding: 12,
                            cursor: "grab",
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                            position: "relative",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 10.5,
                                fontWeight: 700,
                                color: T.primary,
                                background: T.surface,
                                border: `1px solid ${T.border}`,
                                padding: "2px 8px",
                                borderRadius: 999,
                              }}
                            >
                              <Building2 size={11} /> {task.clientName || "General Client"}
                            </span>

                            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                              {isCarryOver && (
                                <span
                                  style={{
                                    fontFamily: monoFont,
                                    fontSize: 9.5,
                                    fontWeight: 700,
                                    color: T.warn,
                                    background: T.warnSoft,
                                    padding: "2px 6px",
                                    borderRadius: 999,
                                  }}
                                >
                                  Pending
                                </span>
                              )}

                              <span
                                style={{
                                  fontFamily: monoFont,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: pStyle.color,
                                  background: pStyle.bg,
                                  padding: "2px 7px",
                                  borderRadius: 999,
                                }}
                              >
                                {task.priority}
                              </span>

                              <button
                                type="button"
                                title="Edit Task"
                                onClick={() => openEditModal(task)}
                                style={{
                                  border: `1px solid ${T.border}`,
                                  background: T.surface,
                                  color: T.textSoft,
                                  borderRadius: 6,
                                  width: 24,
                                  height: 24,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                }}
                              >
                                <Pencil size={12} />
                              </button>

                              <button
                                type="button"
                                title="Delete Task"
                                onClick={() => handleDeleteTask(task)}
                                style={{
                                  border: `1px solid ${T.border}`,
                                  background: T.surface,
                                  color: T.bad,
                                  borderRadius: 6,
                                  width: 24,
                                  height: 24,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <GripVertical size={14} color={T.textFaint} style={{ flexShrink: 0 }} />
                            <span
                              style={{
                                fontFamily: displayFont,
                                fontWeight: 700,
                                fontSize: 13.5,
                                color: T.text,
                                wordBreak: "break-word",
                              }}
                            >
                              {task.title}
                            </span>
                          </div>

                          {task.description && (
                            <p
                              style={{
                                margin: 0,
                                fontSize: 12,
                                color: T.textSoft,
                                lineHeight: 1.45,
                                whiteSpace: "pre-wrap",
                                wordBreak: "break-word",
                              }}
                            >
                              {task.description}
                            </p>
                          )}

                          {reasons.length > 0 && (
                            <div
                              style={{
                                background: T.surface,
                                border: `1px solid ${T.border}`,
                                borderRadius: 8,
                                padding: "6px 8px",
                                display: "flex",
                                flexDirection: "column",
                                gap: 3,
                              }}
                            >
                              {reasons.map((r, i) => (
                                <div key={i} style={{ fontSize: 11, color: T.textSoft, lineHeight: 1.35 }}>
                                  <b style={{ color: T.primary }}>Reason {i + 1}:</b> {r.text}
                                </div>
                              ))}
                            </div>
                          )}

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 8,
                              fontSize: 11.5,
                              color: T.textSoft,
                              borderTop: `1px solid ${T.border}`,
                              paddingTop: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                <UserCheck size={13} color={T.primary} />
                                <span>
                                  <b>{task.assignedToName}</b>
                                </span>
                              </div>
                              {dueDisplay && (
                                <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint }}>
                                  Due: {dueDisplay}
                                </span>
                              )}
                              {task.status === "done" && completedDisplay && (
                                <span style={{ fontFamily: monoFont, fontSize: 10, color: T.good, fontWeight: 700 }}>
                                  Completed: {completedDisplay}
                                </span>
                              )}
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              {showMoverBadge && (
                                <button
                                  type="button"
                                  title="Tap to see who moved this task"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMoverPopup((prev) =>
                                      prev && getTaskId(prev) === taskId ? null : task
                                    );
                                  }}
                                  style={{
                                    width: 24,
                                    height: 24,
                                    borderRadius: "50%",
                                    border: "none",
                                    background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
                                    color: "#fff",
                                    fontFamily: displayFont,
                                    fontWeight: 700,
                                    fontSize: 11.5,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  {getInitialLetter(task.movedByName)}
                                </button>
                              )}
                            </div>
                          </div>

                          {activeMoverPopup && getTaskId(activeMoverPopup) === taskId && showMoverBadge && (
                            <div
                              style={{
                                background: T.surface,
                                border: `1px solid ${T.primary}`,
                                borderRadius: 9,
                                padding: "8px 10px",
                                fontSize: 11.5,
                                color: T.text,
                                boxShadow: T.shadowSm,
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 8,
                              }}
                            >
                              <div>
                                <div>
                                  Moved to <b>{task.status.toUpperCase()}</b> by{" "}
                                  <b style={{ color: T.primary }}>{task.movedByName}</b>
                                </div>
                                {task.movedAt && (
                                  <div style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginTop: 2 }}>
                                    {task.movedAt}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveMoverPopup(null)}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  cursor: "pointer",
                                  color: T.textFaint,
                                  padding: 0,
                                }}
                              >
                                <X size={13} />
                              </button>
                            </div>
                          )}

                          <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginTop: 2 }}>
                            {col.key !== "assigned" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  moveTaskToStage(taskId, col.key === "done" ? "ongoing" : "assigned")
                                }
                                style={{
                                  flex: 1,
                                  padding: "5px 8px",
                                  borderRadius: 7,
                                  border: `1px solid ${T.border}`,
                                  background: T.surface,
                                  color: T.textSoft,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: 4,
                                }}
                              >
                                <ArrowLeft size={12} /> {col.key === "done" ? "Ongoing" : "Assigned"}
                              </button>
                            ) : (
                              <div />
                            )}

                            {col.key !== "done" && (
                              <button
                                type="button"
                                onClick={() =>
                                  moveTaskToStage(taskId, col.key === "assigned" ? "ongoing" : "done")
                                }
                                style={{
                                  flex: 1,
                                  padding: "5px 8px",
                                  borderRadius: 7,
                                  border: "none",
                                  background: col.accent,
                                  color: "#fff",
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: 4,
                                }}
                              >
                                {col.key === "assigned" ? "Ongoing" : "Done"} <ArrowRight size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* EDIT TASK MODAL */}
      {editingTask && (
        <div
          onClick={() => {
            setEditingTask(null);
            setNewReasonInput("");
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={cardStyle({
              width: "100%",
              maxWidth: 540,
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 22,
              background: T.surface,
              border: `1px solid ${T.border}`,
            })}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ fontFamily: displayFont, fontSize: 17, fontWeight: 700, margin: 0, color: T.text }}>
                Edit Task ({editingTask.id || editingTask._id?.slice(-6)})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setNewReasonInput("");
                }}
                style={{
                  border: "none",
                  background: T.bg,
                  borderRadius: "50%",
                  width: 30,
                  height: 30,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: T.textSoft,
                }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditedTask} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name</label>
                {editClientMode === "select" ? (
                  <select
                    value={editingTask.clientName}
                    onChange={(e) => {
                      if (e.target.value === "__CUSTOM__") {
                        setEditClientMode("custom");
                        setEditingTask({ ...editingTask, clientName: "" });
                      } else {
                        setEditingTask({ ...editingTask, clientName: e.target.value });
                      }
                    }}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 9,
                      border: `1px solid ${T.border}`,
                      background: T.bg,
                      color: T.text,
                      fontSize: 13,
                    }}
                  >
                    {clientOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__CUSTOM__">+ Custom Client Name...</option>
                  </select>
                ) : (
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type="text"
                      required
                      value={editingTask.clientName}
                      onChange={(e) => setEditingTask({ ...editingTask, clientName: e.target.value })}
                      style={{
                        flex: 1,
                        padding: "9px 12px",
                        borderRadius: 9,
                        border: `1px solid ${T.primary}`,
                        background: T.bg,
                        color: T.text,
                        fontSize: 13,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setEditClientMode("select")}
                      style={{
                        padding: "0 10px",
                        borderRadius: 8,
                        border: `1px solid ${T.border}`,
                        background: T.surface,
                        fontSize: 11.5,
                        cursor: "pointer",
                      }}
                    >
                      List
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
                <input
                  type="text"
                  required
                  value={editingTask.title}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 9,
                    border: `1px solid ${T.border}`,
                    background: T.bg,
                    color: T.text,
                    fontSize: 13,
                  }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assigned Employee</label>
                  <select
                    value={editingTask.assignedToEmail || editingTask.assignedToName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = assigneeOptions.find(
                        (o) => o.email === val || o.name === val
                      );
                      setEditingTask({
                        ...editingTask,
                        assignedToEmail: match ? match.email : val,
                        assignedToName: match ? match.name : val,
                      });
                    }}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 9,
                      border: `1px solid ${T.border}`,
                      background: T.bg,
                      color: T.text,
                      fontSize: 13,
                    }}
                  >
                    {assigneeOptions.map((emp) => (
                      <option key={emp.email || emp.id} value={emp.email || emp.name}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Status</label>
                  <select
                    value={editingTask.status}
                    onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value })}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 9,
                      border: `1px solid ${T.border}`,
                      background: T.bg,
                      color: T.text,
                      fontSize: 13,
                    }}
                  >
                    <option value="assigned">Assigned</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
                  <select
                    value={editingTask.priority}
                    onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 9,
                      border: `1px solid ${T.border}`,
                      background: T.bg,
                      color: T.text,
                      fontSize: 13,
                    }}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date</label>
                  <input
                    type="date"
                    value={editingTask.dueDate || ""}
                    onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 9,
                      border: `1px solid ${T.border}`,
                      background: T.bg,
                      color: T.text,
                      fontSize: 13,
                    }}
                  />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Description / Notes</label>
                <textarea
                  rows={3}
                  value={editingTask.description || ""}
                  onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 9,
                    border: `1px solid ${T.border}`,
                    background: T.bg,
                    color: T.text,
                    fontFamily: bodyFont,
                    fontSize: 13,
                    outline: "none",
                    resize: "vertical",
                    minHeight: 76,
                    lineHeight: 1.45,
                  }}
                />
              </div>

              {/* Edit Reasons Section (Max 5) */}
              <div
                style={{
                  background: T.bg,
                  border: `1px solid ${T.border}`,
                  borderRadius: 10,
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: T.text }}>
                    Edit Reasons / New Descriptions
                  </label>
                  <span style={{ fontFamily: monoFont, fontSize: 11, fontWeight: 700, color: T.primary }}>
                    {modalReasons.length}/{MAX_EDIT_REASONS} Reasons
                  </span>
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    disabled={!canAddMoreReasons}
                    placeholder={
                      canAddMoreReasons
                        ? `Add Reason ${modalReasons.length + 1} (e.g. Client requested revision)...`
                        : "Max 5 reasons reached"
                    }
                    value={newReasonInput}
                    onChange={(e) => setNewReasonInput(e.target.value)}
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: `1px solid ${T.border}`,
                      background: canAddMoreReasons ? T.surface : T.bg,
                      color: T.text,
                      fontSize: 12.5,
                    }}
                  />
                  <button
                    type="button"
                    disabled={!canAddMoreReasons || !newReasonInput.trim()}
                    onClick={handleAddReasonInModal}
                    style={{
                      ...primaryBtn,
                      padding: "8px 12px",
                      fontSize: 12,
                      opacity: !canAddMoreReasons || !newReasonInput.trim() ? 0.5 : 1,
                    }}
                  >
                    + Add
                  </button>
                </div>

                {modalReasons.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {modalReasons.map((r, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: T.surface,
                          border: `1px solid ${T.border}`,
                          borderRadius: 8,
                          padding: "7px 10px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12,
                        }}
                      >
                        <div>
                          <b style={{ color: T.primary }}>Reason {idx + 1}:</b> {r.text}
                          {r.addedBy && (
                            <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginLeft: 6 }}>
                              ({r.addedBy})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveReasonInModal(idx)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: T.bad,
                            cursor: "pointer",
                            padding: 2,
                          }}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTask(null);
                    setNewReasonInput("");
                  }}
                  style={{
                    padding: "9px 14px",
                    borderRadius: 9,
                    border: `1px solid ${T.border}`,
                    background: T.bg,
                    color: T.textSoft,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button type="submit" style={{ ...primaryBtn, padding: "9px 18px" }}>
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}




// import React, { useState, useEffect, useCallback, useMemo } from "react";
// import {
//   Plus,
//   GripVertical,
//   ArrowRight,
//   ArrowLeft,
//   CheckCircle2,
//   Clock,
//   ListTodo,
//   UserCheck,
//   RefreshCw,
//   X,
//   Building2,
//   Pencil,
//   Trash2,
//   Calendar,
//   Filter,
// } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
// import { apiRequest } from "../api";

// export const TASKS_STORAGE_KEY = "dw_crm_tasks_board_v1";
// const MAX_EDIT_REASONS = 5;

// const DEFAULT_CLIENTS = [
//   "DR.Rajendra Bansal",
//   "Vedoz",
//   "Archerior",
//   "Archana Hospital",
//   "NIKKI'S PRIDE",
//   "Nanuwala",
//   "Mgckart",
//   "Induli",
//   "Tazafal",
//   "Mittal",
//   "TokuMoku",
//   "Hayat",
//   "Brother's Dhaba khatu",
//   "Brother's Dhaba Kukas",
//   "Jinee",
//   "Brother's Dhaba Mahua",
//   "Buffet house",
// ];

// const COLUMNS = [
//   { key: "assigned", title: "Assigned", Icon: ListTodo, accent: T.primary, soft: T.bg },
//   { key: "ongoing", title: "Ongoing", Icon: Clock, accent: T.warn, soft: T.warnSoft },
//   { key: "done", title: "Done", Icon: CheckCircle2, accent: T.good, soft: T.goodSoft },
// ];

// const PRIORITY_STYLE = {
//   High: { color: T.bad, bg: T.badSoft },
//   Medium: { color: T.warn, bg: T.warnSoft },
//   Low: { color: T.primary, bg: T.bg },
// };

// export const getTaskId = (task) => task?._id || task?.id;

// const getInitialLetter = (name) => {
//   const clean = String(name || "").trim();
//   return clean ? clean.charAt(0).toUpperCase() : "U";
// };

// export const getLocalDateStr = (offsetDays = 0) => {
//   const d = new Date();
//   d.setDate(d.getDate() + offsetDays);
//   const year = d.getFullYear();
//   const month = String(d.getMonth() + 1).padStart(2, "0");
//   const day = String(d.getDate()).padStart(2, "0");
//   return `${year}-${month}-${day}`;
// };

// export const getTaskCompletionDate = (task) => {
//   if (task?.completedDate) return String(task.completedDate).slice(0, 10);
//   if (task?.postedAt) {
//     const parsed = new Date(task.postedAt);
//     if (!Number.isNaN(parsed.getTime())) {
//       const y = parsed.getFullYear();
//       const m = String(parsed.getMonth() + 1).padStart(2, "0");
//       const d = String(parsed.getDate()).padStart(2, "0");
//       return `${y}-${m}-${d}`;
//     }
//   }
//   if (
//     task?.movedAt &&
//     (task?.status === "done" || task?.postingStage === "received" || task?.postingStage === "posting")
//   ) {
//     const parsed = new Date(task.movedAt);
//     if (!Number.isNaN(parsed.getTime())) {
//       const y = parsed.getFullYear();
//       const m = String(parsed.getMonth() + 1).padStart(2, "0");
//       const d = String(parsed.getDate()).padStart(2, "0");
//       return `${y}-${m}-${d}`;
//     }
//   }
//   return task?.dueDate || task?.createdDate || (task?.createdAt ? task.createdAt.slice(0, 10) : "");
// };

// export const loadSavedTasks = () => {
//   try {
//     const raw = localStorage.getItem(TASKS_STORAGE_KEY);
//     if (!raw) return [];
//     const parsed = JSON.parse(raw);
//     return Array.isArray(parsed) ? parsed : [];
//   } catch {
//     return [];
//   }
// };

// export const saveTasksToStorage = (tasks) => {
//   try {
//     localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
//     window.dispatchEvent(new Event("dw_tasks_updated"));
//   } catch {
//     // ignore storage errors
//   }
// };

// export const fetchTasksFromApi = async () => {
//   const data = await apiRequest("/tasks");
//   return Array.isArray(data) ? data : Array.isArray(data?.tasks) ? data.tasks : [];
// };

// export default function TaskManagerPage({ currentUser, searchQuery = "" }) {
//   const [employees, setEmployees] = useState([]);
//   const [loadingEmp, setLoadingEmp] = useState(false);
//   const [loadingTasks, setLoadingTasks] = useState(false);

//   const [tasks, setTasks] = useState(loadSavedTasks);

//   const [title, setTitle] = useState("");
//   const [description, setDescription] = useState("");
//   const [priority, setPriority] = useState("Medium");
//   const [dueDate, setDueDate] = useState(() => getLocalDateStr(0));
//   const [assigneeEmail, setAssigneeEmail] = useState("");
//   const [selectedClientOption, setSelectedClientOption] = useState(DEFAULT_CLIENTS[0]);
//   const [customClientName, setCustomClientName] = useState("");

//   // Default today: shows today + previous incomplete tasks; hides future due dates
//   const [dateFilterMode, setDateFilterMode] = useState("today");
//   const [customFilterDate, setCustomFilterDate] = useState(getLocalDateStr(0));
//   const [clientFilter, setClientFilter] = useState("ALL");
//   const [employeeFilter, setEmployeeFilter] = useState("ALL");
//   const [dueDateFilter, setDueDateFilter] = useState("");
//   const [priorityFilter, setPriorityFilter] = useState("ALL");

//   const [editingTask, setEditingTask] = useState(null);
//   const [editClientMode, setEditClientMode] = useState("select");
//   const [newReasonInput, setNewReasonInput] = useState("");

//   const [draggedTaskId, setDraggedTaskId] = useState(null);
//   const [dragOverCol, setDragOverCol] = useState(null);
//   const [activeMoverPopup, setActiveMoverPopup] = useState(null);

//   const actorName = currentUser?.name || currentUser?.email || "User";
//   const actorEmail = (currentUser?.email || "").toLowerCase();
//   const actorRole = currentUser?.role || "Employee";
//   const isAdmin = String(actorRole).toLowerCase() === "admin";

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
//     const syncFromStorage = () => {
//       setTasks(loadSavedTasks());
//     };
//     window.addEventListener("storage", syncFromStorage);
//     window.addEventListener("dw_tasks_updated", syncFromStorage);
//     return () => {
//       window.removeEventListener("storage", syncFromStorage);
//       window.removeEventListener("dw_tasks_updated", syncFromStorage);
//     };
//   }, []);

//   const fetchEmployees = useCallback(async () => {
//     try {
//       setLoadingEmp(true);
//       const data = await apiRequest("/employees");
//       const list = Array.isArray(data) ? data : [];
//       setEmployees(list);
//       if (list.length > 0 && !assigneeEmail) {
//         setAssigneeEmail(list[0].email || list[0]._id || "");
//       }
//     } catch {
//       setEmployees([]);
//     } finally {
//       setLoadingEmp(false);
//     }
//   }, [assigneeEmail]);

//   useEffect(() => {
//     fetchEmployees();
//   }, [fetchEmployees]);

//   // Task Board: Admin sees all tasks; employee sees only tasks assigned to/created by them
//   const userScopedTasks = useMemo(() => {
//     if (isAdmin || !actorEmail) return tasks;
//     const cleanActorName = String(actorName || "").trim().toLowerCase();
//     return tasks.filter((t) => {
//       const assignedEmail = String(t.assignedToEmail || "").trim().toLowerCase();
//       const createdEmail = String(t.createdByEmail || "").trim().toLowerCase();
//       const assignedName = String(t.assignedToName || "").trim().toLowerCase();
//       return (
//         assignedEmail === actorEmail ||
//         createdEmail === actorEmail ||
//         (!assignedEmail && cleanActorName && assignedName === cleanActorName)
//       );
//     });
//   }, [tasks, isAdmin, actorEmail, actorName]);

//   const clientOptions = useMemo(() => {
//     const set = new Set(DEFAULT_CLIENTS);
//     userScopedTasks.forEach((t) => {
//       if (t.clientName && String(t.clientName).trim()) {
//         set.add(String(t.clientName).trim());
//       }
//     });
//     return Array.from(set);
//   }, [userScopedTasks]);

//   const employeeFilterOptions = useMemo(() => {
//     const map = new Map();
//     userScopedTasks.forEach((t) => {
//       const label = String(t.assignedToName || t.assignedToEmail || "").trim();
//       if (!label) return;
//       const key = String(t.assignedToEmail || label).trim().toLowerCase();
//       if (!map.has(key)) map.set(key, label);
//     });
//     return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
//   }, [userScopedTasks]);

//   const assigneeOptions = useMemo(() => {
//     const map = new Map();

//     if (currentUser?.email) {
//       map.set(currentUser.email.toLowerCase(), {
//         id: currentUser._id || currentUser.email,
//         name: currentUser.name || currentUser.email,
//         email: currentUser.email,
//         role: currentUser.role || "User",
//         department: currentUser.department || "",
//       });
//     }

//     employees.forEach((emp) => {
//       const key = (emp.email || emp._id || "").toLowerCase();
//       if (!key) return;
//       map.set(key, {
//         id: emp._id || emp.email,
//         name: emp.name || emp.email,
//         email: emp.email || "",
//         role: emp.designation || emp.role || "Employee",
//         department: emp.department || "",
//       });
//     });

//     return Array.from(map.values());
//   }, [employees, currentUser]);

//   const handleCreateTask = async (e) => {
//     e.preventDefault();
//     if (!title.trim()) return;

//     const todayStr = getLocalDateStr(0);
//     const finalDueDate = dueDate || todayStr;

//     const finalClient =
//       selectedClientOption === "__CUSTOM__"
//         ? customClientName.trim() || "General Client"
//         : selectedClientOption;

//     const chosen =
//       assigneeOptions.find(
//         (opt) =>
//           (opt.email && opt.email.toLowerCase() === assigneeEmail.toLowerCase()) ||
//           String(opt.id) === String(assigneeEmail)
//       ) ||
//       assigneeOptions[0] || {
//         name: actorName,
//         email: actorEmail,
//         role: actorRole,
//       };

//     const payload = {
//       clientName: finalClient,
//       title: title.trim(),
//       description: description.trim(),
//       editReasons: [],
//       priority,
//       dueDate: finalDueDate,
//       createdDate: todayStr,
//       completedDate: "",
//       status: "assigned",
//       postingStage: "assigned",
//       assignedToName: chosen.name,
//       assignedToEmail: chosen.email,
//       assignedToRole: chosen.role,
//       createdByName: actorName,
//       createdByEmail: actorEmail,
//     };

//     try {
//       const res = await apiRequest("/tasks", "POST", payload);
//       const created = res?.task || { ...payload, id: `TSK-${Date.now().toString().slice(-6)}` };
//       setTasks((prev) => {
//         const next = [created, ...prev];
//         saveTasksToStorage(next);
//         return next;
//       });
//     } catch (err) {
//       alert("Backend me task save nahi ho paya: " + err.message);
//       const fallbackTask = {
//         ...payload,
//         id: `TSK-${Date.now().toString().slice(-6)}`,
//         createdAt: new Date().toISOString(),
//       };
//       setTasks((prev) => {
//         const next = [fallbackTask, ...prev];
//         saveTasksToStorage(next);
//         return next;
//       });
//     }

//     setTitle("");
//     setDescription("");
//     setDueDate(todayStr);
//     setPriority("Medium");
//     if (selectedClientOption === "__CUSTOM__") {
//       setSelectedClientOption(finalClient);
//       setCustomClientName("");
//     }
//   };

//   const moveTaskToStage = async (taskId, nextStage) => {
//     const target = tasks.find((t) => getTaskId(t) === taskId);
//     if (!target || target.status === nextStage) return;

//     const shouldRecordMover = nextStage === "ongoing" || nextStage === "done";
//     const nextPostingStage =
//       nextStage === "done"
//         ? target.postingStage === "posting"
//           ? "posting"
//           : "received"
//         : "assigned";

//     const todayDate = getLocalDateStr(0);
//     const nextCompletedDate = nextStage === "done" ? target.completedDate || todayDate : "";

//     const updatedFields = {
//       status: nextStage,
//       postingStage: nextPostingStage,
//       completedDate: nextCompletedDate,
//       movedByName: shouldRecordMover ? actorName : target.movedByName || "",
//       movedByEmail: shouldRecordMover ? actorEmail : target.movedByEmail || "",
//       movedByRole: shouldRecordMover ? actorRole : target.movedByRole || "",
//       movedAt: shouldRecordMover ? new Date().toLocaleString("en-IN") : target.movedAt || "",
//     };

//     setTasks((prev) => {
//       const next = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
//       saveTasksToStorage(next);
//       return next;
//     });
//     setActiveMoverPopup(null);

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

//   const openEditModal = (task) => {
//     const existsInOptions = clientOptions.includes(task.clientName);
//     setEditClientMode(existsInOptions ? "select" : "custom");
//     setNewReasonInput("");
//     setEditingTask({
//       ...task,
//       editReasons: Array.isArray(task.editReasons) ? task.editReasons.slice(0, MAX_EDIT_REASONS) : [],
//       _editId: getTaskId(task),
//     });
//   };

//   const handleAddReasonInModal = () => {
//     if (!editingTask) return;
//     const trimmed = newReasonInput.trim();
//     if (!trimmed) return;
//     const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
//     if (currentReasons.length >= MAX_EDIT_REASONS) return;

//     const nextReasons = [
//       ...currentReasons,
//       {
//         text: trimmed,
//         addedBy: actorName,
//         addedAt: new Date().toLocaleString("en-IN"),
//       },
//     ];
//     setEditingTask({ ...editingTask, editReasons: nextReasons });
//     setNewReasonInput("");
//   };

//   const handleRemoveReasonInModal = (idx) => {
//     if (!editingTask) return;
//     const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
//     setEditingTask({
//       ...editingTask,
//       editReasons: currentReasons.filter((_, i) => i !== idx),
//     });
//   };

//   const handleSaveEditedTask = async (e) => {
//     e.preventDefault();
//     if (!editingTask || !editingTask.title.trim()) return;

//     const editId = editingTask._editId || getTaskId(editingTask);
//     const chosenEmp = assigneeOptions.find(
//       (opt) =>
//         (opt.email && opt.email.toLowerCase() === (editingTask.assignedToEmail || "").toLowerCase()) ||
//         opt.name === editingTask.assignedToName
//     );

//     const nextPostingStage =
//       editingTask.status === "done"
//         ? editingTask.postingStage === "posting"
//           ? "posting"
//           : "received"
//         : "assigned";

//     const nextCompletedDate =
//       editingTask.status === "done" ? editingTask.completedDate || getLocalDateStr(0) : "";

//     let finalReasons = Array.isArray(editingTask.editReasons)
//       ? editingTask.editReasons.slice(0, MAX_EDIT_REASONS)
//       : [];

//     if (newReasonInput.trim() && finalReasons.length < MAX_EDIT_REASONS) {
//       finalReasons = [
//         ...finalReasons,
//         {
//           text: newReasonInput.trim(),
//           addedBy: actorName,
//           addedAt: new Date().toLocaleString("en-IN"),
//         },
//       ];
//     }

//     const updatedPayload = {
//       clientName: (editingTask.clientName || "").trim() || "General Client",
//       title: editingTask.title.trim(),
//       description: (editingTask.description || "").trim(),
//       editReasons: finalReasons,
//       priority: editingTask.priority || "Medium",
//       dueDate: editingTask.dueDate || "",
//       completedDate: nextCompletedDate,
//       status: editingTask.status,
//       postingStage: nextPostingStage,
//       assignedToName: chosenEmp ? chosenEmp.name : editingTask.assignedToName,
//       assignedToEmail: chosenEmp ? chosenEmp.email : editingTask.assignedToEmail,
//       assignedToRole: chosenEmp ? chosenEmp.role : editingTask.assignedToRole,
//     };

//     setTasks((prev) => {
//       const next = prev.map((t) => (getTaskId(t) === editId ? { ...t, ...updatedPayload } : t));
//       saveTasksToStorage(next);
//       return next;
//     });
//     setEditingTask(null);
//     setNewReasonInput("");

//     if (editingTask._id) {
//       try {
//         const res = await apiRequest(`/tasks/${editingTask._id}`, "PUT", updatedPayload);
//         if (res?.task) {
//           setTasks((prev) => {
//             const next = prev.map((t) => (getTaskId(t) === editId ? res.task : t));
//             saveTasksToStorage(next);
//             return next;
//           });
//         }
//       } catch {
//         // local state already updated
//       }
//     }
//   };

//   const handleDeleteTask = async (task) => {
//     const taskId = getTaskId(task);
//     if (!window.confirm(`Kya aap "${task.title}" task ko delete karna chahte hain?`)) return;

//     setTasks((prev) => {
//       const next = prev.filter((t) => getTaskId(t) !== taskId);
//       saveTasksToStorage(next);
//       return next;
//     });
//     if (activeMoverPopup && getTaskId(activeMoverPopup) === taskId) {
//       setActiveMoverPopup(null);
//     }

//     if (task._id) {
//       try {
//         await apiRequest(`/tasks/${task._id}`, "DELETE");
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

//   const handleDragOver = (e, colKey) => {
//     e.preventDefault();
//     e.dataTransfer.dropEffect = "move";
//     if (dragOverCol !== colKey) {
//       setDragOverCol(colKey);
//     }
//   };

//   const handleDrop = (e, colKey) => {
//     e.preventDefault();
//     const idFromTransfer = e.dataTransfer.getData("text/plain");
//     const targetId = idFromTransfer || draggedTaskId;
//     if (targetId) {
//       moveTaskToStage(targetId, colKey);
//     }
//     setDraggedTaskId(null);
//     setDragOverCol(null);
//   };

//   const todayStr = getLocalDateStr(0);
//   const yesterdayStr = getLocalDateStr(-1);

//   const filteredTasks = userScopedTasks.filter((t) => {
//     const taskDueDate = t.dueDate || t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
//     const completionDate = getTaskCompletionDate(t);
//     const isDoneTask = t.status === "done";

//     if (dateFilterMode === "today") {
//       if (isDoneTask) {
//         if (completionDate !== todayStr) return false;
//       } else {
//         // Today + previous pending tasks; hide future due dates
//         if (!taskDueDate || taskDueDate > todayStr) return false;
//       }
//     } else if (dateFilterMode === "yesterday") {
//       const target = isDoneTask ? completionDate : taskDueDate;
//       if (target !== yesterdayStr) return false;
//     } else if (dateFilterMode === "custom" && customFilterDate) {
//       const target = isDoneTask ? completionDate : taskDueDate;
//       if (target !== customFilterDate) return false;
//     }

//     if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) {
//       return false;
//     }

//     if (employeeFilter !== "ALL") {
//       const empKey = String(t.assignedToEmail || t.assignedToName || "").trim().toLowerCase();
//       if (empKey !== employeeFilter) return false;
//     }

//     if (dueDateFilter && (t.dueDate || "") !== dueDateFilter) {
//       return false;
//     }

//     if (priorityFilter !== "ALL" && (t.priority || "Medium") !== priorityFilter) {
//       return false;
//     }

//     const q = searchQuery.trim().toLowerCase();
//     if (!q) return true;
//     return (
//       (t.title || "").toLowerCase().includes(q) ||
//       (t.clientName || "").toLowerCase().includes(q) ||
//       (t.description || "").toLowerCase().includes(q) ||
//       (t.assignedToName || "").toLowerCase().includes(q) ||
//       (t.movedByName || "").toLowerCase().includes(q)
//     );
//   });

//   const modalReasons = Array.isArray(editingTask?.editReasons) ? editingTask.editReasons : [];
//   const canAddMoreReasons = modalReasons.length < MAX_EDIT_REASONS;

//   return (
//     <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
//       <div
//         style={{
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           marginBottom: 20,
//           flexWrap: "wrap",
//           gap: 10,
//         }}
//       >
//         <PageHeader
//           title="Task Board & Assignment"
//           subtitle={
//             isAdmin
//               ? "Due date se tasks fetch hote hain — aaj ke + pending purane tasks (future hide)"
//               : `Aapke tasks (${actorName}) — aaj ke + pending purane tasks`
//           }
//         />
//         <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
//           <button
//             type="button"
//             onClick={loadTasks}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.text,
//               border: `1px solid ${T.border}`,
//               display: "flex",
//               alignItems: "center",
//               gap: 6,
//             }}
//           >
//             <RefreshCw size={14} /> {loadingTasks ? "Syncing..." : "Sync Tasks"}
//           </button>
//           <button
//             type="button"
//             onClick={fetchEmployees}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.text,
//               border: `1px solid ${T.border}`,
//               display: "flex",
//               alignItems: "center",
//               gap: 6,
//             }}
//           >
//             <RefreshCw size={14} /> {loadingEmp ? "Loading..." : "Refresh Employees"}
//           </button>
//         </div>
//       </div>

//       <section style={cardStyle({ padding: 20, marginBottom: 22, border: `1px solid ${T.border}` })}>
//         <div
//           style={{
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "space-between",
//             marginBottom: 14,
//             flexWrap: "wrap",
//             gap: 8,
//           }}
//         >
//           <div>
//             <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
//               1. Create & Assign New Task
//             </h2>
//             <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
//               Admin ya employee kisi bhi client ke liye task assign kar sakte hain
//             </p>
//           </div>
//           <span
//             style={{
//               fontFamily: monoFont,
//               fontSize: 11,
//               color: T.primary,
//               background: T.bg,
//               border: `1px solid ${T.border}`,
//               padding: "4px 10px",
//               borderRadius: 999,
//             }}
//           >
//             By: {actorName}
//           </span>
//         </div>

//         <form
//           onSubmit={handleCreateTask}
//           style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}
//         >
//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name *</label>
//             <select
//               value={selectedClientOption}
//               onChange={(e) => setSelectedClientOption(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               {clientOptions.map((c) => (
//                 <option key={c} value={c}>
//                   {c}
//                 </option>
//               ))}
//               <option value="__CUSTOM__">+ Custom Client Name...</option>
//             </select>
//             {selectedClientOption === "__CUSTOM__" && (
//               <input
//                 type="text"
//                 required
//                 placeholder="Enter new client name..."
//                 value={customClientName}
//                 onChange={(e) => setCustomClientName(e.target.value)}
//                 style={{
//                   marginTop: 4,
//                   padding: "8px 11px",
//                   borderRadius: 8,
//                   border: `1px solid ${T.primary}`,
//                   background: T.surface,
//                   color: T.text,
//                   fontFamily: bodyFont,
//                   fontSize: 12.5,
//                   outline: "none",
//                 }}
//               />
//             )}
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
//             <input
//               type="text"
//               required
//               placeholder="e.g. Reel edit & carousel design"
//               value={title}
//               onChange={(e) => setTitle(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assign To (Employee)</label>
//             <select
//               value={assigneeEmail}
//               onChange={(e) => setAssigneeEmail(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               {assigneeOptions.length === 0 ? (
//                 <option value={actorName}>{actorName}</option>
//               ) : (
//                 assigneeOptions.map((emp) => (
//                   <option key={emp.email || emp.id} value={emp.email || emp.id}>
//                     {emp.name} {emp.department ? `(${emp.department})` : ""}
//                   </option>
//                 ))
//               )}
//             </select>
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
//             <select
//               value={priority}
//               onChange={(e) => setPriority(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               <option value="High">High</option>
//               <option value="Medium">Medium</option>
//               <option value="Low">Low</option>
//             </select>
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date *</label>
//             <input
//               type="date"
//               required
//               value={dueDate}
//               onChange={(e) => setDueDate(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div>

//           <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Details / Notes</label>
//             <textarea
//               rows={3}
//               placeholder="Short instructions or deliverable details..."
//               value={description}
//               onChange={(e) => setDescription(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//                 resize: "vertical",
//                 minHeight: 76,
//                 lineHeight: 1.45,
//               }}
//             />
//           </div>

//           <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
//             <button
//               type="submit"
//               style={{
//                 ...primaryBtn,
//                 display: "inline-flex",
//                 alignItems: "center",
//                 gap: 6,
//                 padding: "10px 18px",
//               }}
//             >
//               <Plus size={15} /> Create & Assign Task
//             </button>
//           </div>
//         </form>
//       </section>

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
//         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1 }}>
//           <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
//             <span
//               style={{
//                 display: "inline-flex",
//                 alignItems: "center",
//                 gap: 5,
//                 fontSize: 12,
//                 fontWeight: 700,
//                 color: T.textSoft,
//                 marginRight: 2,
//               }}
//             >
//               <Calendar size={14} color={T.primary} /> Schedule:
//             </span>
//             {[
//               { id: "today", label: "Today (+ Pending)" },
//               { id: "yesterday", label: "Yesterday (Kal)" },
//               { id: "all", label: "All Dates" },
//               { id: "custom", label: "Pick Date" },
//             ].map((btn) => (
//               <button
//                 key={btn.id}
//                 type="button"
//                 onClick={() => setDateFilterMode(btn.id)}
//                 style={{
//                   padding: "5px 10px",
//                   borderRadius: 8,
//                   border: `1px solid ${dateFilterMode === btn.id ? T.primary : T.border}`,
//                   background: dateFilterMode === btn.id ? T.primary : T.bg,
//                   color: dateFilterMode === btn.id ? "#fff" : T.textSoft,
//                   fontSize: 12,
//                   fontWeight: 600,
//                   cursor: "pointer",
//                 }}
//               >
//                 {btn.label}
//               </button>
//             ))}
//             {dateFilterMode === "custom" && (
//               <input
//                 type="date"
//                 value={customFilterDate}
//                 onChange={(e) => setCustomFilterDate(e.target.value)}
//                 style={{
//                   padding: "4px 9px",
//                   borderRadius: 8,
//                   border: `1px solid ${T.primary}`,
//                   background: T.surface,
//                   color: T.text,
//                   fontSize: 12,
//                 }}
//               />
//             )}
//           </div>

//           <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
//             <Filter size={14} color={T.primary} />

//             <select
//               value={clientFilter}
//               onChange={(e) => setClientFilter(e.target.value)}
//               style={{
//                 padding: "6px 10px",
//                 borderRadius: 8,
//                 border: `1px solid ${T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             >
//               <option value="ALL">All Clients ({userScopedTasks.length})</option>
//               {clientOptions.map((c) => (
//                 <option key={c} value={c}>
//                   {c}
//                 </option>
//               ))}
//             </select>

//             {isAdmin && (
//               <select
//                 value={employeeFilter}
//                 onChange={(e) => setEmployeeFilter(e.target.value)}
//                 style={{
//                   padding: "6px 10px",
//                   borderRadius: 8,
//                   border: `1px solid ${T.border}`,
//                   background: T.bg,
//                   color: T.text,
//                   fontSize: 12,
//                   fontWeight: 600,
//                 }}
//               >
//                 <option value="ALL">All Employees</option>
//                 {employeeFilterOptions.map((emp) => (
//                   <option key={emp.value} value={emp.value}>
//                     {emp.label}
//                   </option>
//                 ))}
//               </select>
//             )}

//             <input
//               type="date"
//               title="Filter by Due Date"
//               value={dueDateFilter}
//               onChange={(e) => setDueDateFilter(e.target.value)}
//               style={{
//                 padding: "5px 9px",
//                 borderRadius: 8,
//                 border: `1px solid ${dueDateFilter ? T.primary : T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             />

//             <select
//               value={priorityFilter}
//               onChange={(e) => setPriorityFilter(e.target.value)}
//               style={{
//                 padding: "6px 10px",
//                 borderRadius: 8,
//                 border: `1px solid ${T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             >
//               <option value="ALL">All Priorities</option>
//               <option value="High">High</option>
//               <option value="Medium">Medium</option>
//               <option value="Low">Low</option>
//             </select>
//           </div>
//         </div>

//         {(dateFilterMode !== "today" ||
//           clientFilter !== "ALL" ||
//           employeeFilter !== "ALL" ||
//           dueDateFilter ||
//           priorityFilter !== "ALL") && (
//           <button
//             type="button"
//             onClick={() => {
//               setDateFilterMode("today");
//               setClientFilter("ALL");
//               setEmployeeFilter("ALL");
//               setDueDateFilter("");
//               setPriorityFilter("ALL");
//             }}
//             style={{
//               padding: "5px 10px",
//               borderRadius: 8,
//               border: `1px solid ${T.border}`,
//               background: T.surface,
//               color: T.textSoft,
//               fontSize: 12,
//               fontWeight: 600,
//               cursor: "pointer",
//             }}
//           >
//             Reset
//           </button>
//         )}
//       </div>

//       <section>
//         <div style={{ marginBottom: 12 }}>
//           <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
//             2. Task Status Board (Assigned • Ongoing • Done)
//           </h2>
//           <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
//             Drag & drop se status badlein, pencil icon se edit karein, aur done hone par Social Media Posting page me automatically sync hoga.
//           </p>
//         </div>

//         <div
//           style={{
//             display: "grid",
//             gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
//             gap: 16,
//             alignItems: "start",
//           }}
//         >
//           {COLUMNS.map((col) => {
//             const ColIcon = col.Icon;
//             const colTasks = filteredTasks.filter((t) => t.status === col.key);
//             const isOver = dragOverCol === col.key;

//             return (
//               <div
//                 key={col.key}
//                 onDragOver={(e) => handleDragOver(e, col.key)}
//                 onDragLeave={() => setDragOverCol(null)}
//                 onDrop={(e) => handleDrop(e, col.key)}
//                 style={cardStyle({
//                   padding: 14,
//                   minHeight: 360,
//                   background: isOver ? T.bg : T.surface,
//                   border: `1.5px dashed ${isOver ? col.accent : T.border}`,
//                   display: "flex",
//                   flexDirection: "column",
//                   gap: 12,
//                 })}
//               >
//                 <div
//                   style={{
//                     display: "flex",
//                     alignItems: "center",
//                     justifyContent: "space-between",
//                     paddingBottom: 10,
//                     borderBottom: `1px solid ${T.border}`,
//                   }}
//                 >
//                   <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                     <div
//                       style={{
//                         width: 28,
//                         height: 28,
//                         borderRadius: 8,
//                         background: col.soft,
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                       }}
//                     >
//                       <ColIcon size={15} color={col.accent} />
//                     </div>
//                     <span style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 14.5, color: T.text }}>
//                       {col.title}
//                     </span>
//                   </div>

//                   <span
//                     style={{
//                       fontFamily: monoFont,
//                       fontSize: 11,
//                       fontWeight: 700,
//                       color: col.accent,
//                       background: col.soft,
//                       padding: "2px 9px",
//                       borderRadius: 999,
//                     }}
//                   >
//                     {colTasks.length}
//                   </span>
//                 </div>

//                 {colTasks.length === 0 ? (
//                   <div
//                     style={{
//                       flex: 1,
//                       display: "flex",
//                       alignItems: "center",
//                       justifyContent: "center",
//                       color: T.textFaint,
//                       fontSize: 12.5,
//                       padding: "32px 12px",
//                       textAlign: "center",
//                     }}
//                   >
//                     {col.key === "assigned"
//                       ? "Is filter me koi assigned task nahi hai."
//                       : `${col.title} me task drop karein.`}
//                   </div>
//                 ) : (
//                   <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
//                     {colTasks.map((task) => {
//                       const taskId = getTaskId(task);
//                       const pStyle = PRIORITY_STYLE[task.priority] || PRIORITY_STYLE.Medium;
//                       const showMoverBadge =
//                         (task.status === "ongoing" || task.status === "done") && task.movedByName;
//                       const dueDisplay =
//                         task.dueDate || task.createdDate || (task.createdAt ? task.createdAt.slice(0, 10) : "");
//                       const completedDisplay = getTaskCompletionDate(task);
//                       const isCarryOver =
//                         task.status !== "done" && dueDisplay && dueDisplay < todayStr;
//                       const reasons = Array.isArray(task.editReasons) ? task.editReasons : [];

//                       return (
//                         <div
//                           key={taskId}
//                           draggable
//                           onDragStart={(e) => handleDragStart(e, taskId)}
//                           onDragEnd={() => {
//                             setDraggedTaskId(null);
//                             setDragOverCol(null);
//                           }}
//                           style={{
//                             background: T.bg,
//                             border: `1px solid ${isCarryOver ? T.warn : T.border}`,
//                             borderRadius: 12,
//                             padding: 12,
//                             cursor: "grab",
//                             display: "flex",
//                             flexDirection: "column",
//                             gap: 8,
//                             position: "relative",
//                           }}
//                         >
//                           <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
//                             <span
//                               style={{
//                                 display: "inline-flex",
//                                 alignItems: "center",
//                                 gap: 4,
//                                 fontSize: 10.5,
//                                 fontWeight: 700,
//                                 color: T.primary,
//                                 background: T.surface,
//                                 border: `1px solid ${T.border}`,
//                                 padding: "2px 8px",
//                                 borderRadius: 999,
//                               }}
//                             >
//                               <Building2 size={11} /> {task.clientName || "General Client"}
//                             </span>

//                             <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
//                               {isCarryOver && (
//                                 <span
//                                   style={{
//                                     fontFamily: monoFont,
//                                     fontSize: 9.5,
//                                     fontWeight: 700,
//                                     color: T.warn,
//                                     background: T.warnSoft,
//                                     padding: "2px 6px",
//                                     borderRadius: 999,
//                                   }}
//                                 >
//                                   Pending
//                                 </span>
//                               )}

//                               <span
//                                 style={{
//                                   fontFamily: monoFont,
//                                   fontSize: 10,
//                                   fontWeight: 700,
//                                   color: pStyle.color,
//                                   background: pStyle.bg,
//                                   padding: "2px 7px",
//                                   borderRadius: 999,
//                                 }}
//                               >
//                                 {task.priority}
//                               </span>

//                               <button
//                                 type="button"
//                                 title="Edit Task"
//                                 onClick={() => openEditModal(task)}
//                                 style={{
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.textSoft,
//                                   borderRadius: 6,
//                                   width: 24,
//                                   height: 24,
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   cursor: "pointer",
//                                 }}
//                               >
//                                 <Pencil size={12} />
//                               </button>

//                               <button
//                                 type="button"
//                                 title="Delete Task"
//                                 onClick={() => handleDeleteTask(task)}
//                                 style={{
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.bad,
//                                   borderRadius: 6,
//                                   width: 24,
//                                   height: 24,
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   cursor: "pointer",
//                                 }}
//                               >
//                                 <Trash2 size={12} />
//                               </button>
//                             </div>
//                           </div>

//                           <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                             <GripVertical size={14} color={T.textFaint} style={{ flexShrink: 0 }} />
//                             <span
//                               style={{
//                                 fontFamily: displayFont,
//                                 fontWeight: 700,
//                                 fontSize: 13.5,
//                                 color: T.text,
//                                 wordBreak: "break-word",
//                               }}
//                             >
//                               {task.title}
//                             </span>
//                           </div>

//                           {task.description && (
//                             <p
//                               style={{
//                                 margin: 0,
//                                 fontSize: 12,
//                                 color: T.textSoft,
//                                 lineHeight: 1.45,
//                                 whiteSpace: "pre-wrap",
//                                 wordBreak: "break-word",
//                               }}
//                             >
//                               {task.description}
//                             </p>
//                           )}

//                           {reasons.length > 0 && (
//                             <div
//                               style={{
//                                 background: T.surface,
//                                 border: `1px solid ${T.border}`,
//                                 borderRadius: 8,
//                                 padding: "6px 8px",
//                                 display: "flex",
//                                 flexDirection: "column",
//                                 gap: 3,
//                               }}
//                             >
//                               {reasons.map((r, i) => (
//                                 <div key={i} style={{ fontSize: 11, color: T.textSoft, lineHeight: 1.35 }}>
//                                   <b style={{ color: T.primary }}>Reason {i + 1}:</b> {r.text}
//                                 </div>
//                               ))}
//                             </div>
//                           )}

//                           <div
//                             style={{
//                               display: "flex",
//                               alignItems: "center",
//                               justifyContent: "space-between",
//                               gap: 8,
//                               fontSize: 11.5,
//                               color: T.textSoft,
//                               borderTop: `1px solid ${T.border}`,
//                               paddingTop: 8,
//                               flexWrap: "wrap",
//                             }}
//                           >
//                             <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
//                               <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
//                                 <UserCheck size={13} color={T.primary} />
//                                 <span>
//                                   <b>{task.assignedToName}</b>
//                                 </span>
//                               </div>
//                               {dueDisplay && (
//                                 <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint }}>
//                                   Due: {dueDisplay}
//                                 </span>
//                               )}
//                               {task.status === "done" && completedDisplay && (
//                                 <span style={{ fontFamily: monoFont, fontSize: 10, color: T.good, fontWeight: 700 }}>
//                                   Completed: {completedDisplay}
//                                 </span>
//                               )}
//                             </div>

//                             <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                               {showMoverBadge && (
//                                 <button
//                                   type="button"
//                                   title="Tap to see who moved this task"
//                                   onClick={(e) => {
//                                     e.stopPropagation();
//                                     setActiveMoverPopup((prev) =>
//                                       prev && getTaskId(prev) === taskId ? null : task
//                                     );
//                                   }}
//                                   style={{
//                                     width: 24,
//                                     height: 24,
//                                     borderRadius: "50%",
//                                     border: "none",
//                                     background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
//                                     color: "#fff",
//                                     fontFamily: displayFont,
//                                     fontWeight: 700,
//                                     fontSize: 11.5,
//                                     cursor: "pointer",
//                                     display: "inline-flex",
//                                     alignItems: "center",
//                                     justifyContent: "center",
//                                     flexShrink: 0,
//                                   }}
//                                 >
//                                   {getInitialLetter(task.movedByName)}
//                                 </button>
//                               )}
//                             </div>
//                           </div>

//                           {activeMoverPopup && getTaskId(activeMoverPopup) === taskId && showMoverBadge && (
//                             <div
//                               style={{
//                                 background: T.surface,
//                                 border: `1px solid ${T.primary}`,
//                                 borderRadius: 9,
//                                 padding: "8px 10px",
//                                 fontSize: 11.5,
//                                 color: T.text,
//                                 boxShadow: T.shadowSm,
//                                 display: "flex",
//                                 justifyContent: "space-between",
//                                 alignItems: "flex-start",
//                                 gap: 8,
//                               }}
//                             >
//                               <div>
//                                 <div>
//                                   Moved to <b>{task.status.toUpperCase()}</b> by{" "}
//                                   <b style={{ color: T.primary }}>{task.movedByName}</b>
//                                 </div>
//                                 {task.movedAt && (
//                                   <div style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginTop: 2 }}>
//                                     {task.movedAt}
//                                   </div>
//                                 )}
//                               </div>
//                               <button
//                                 type="button"
//                                 onClick={() => setActiveMoverPopup(null)}
//                                 style={{
//                                   background: "transparent",
//                                   border: "none",
//                                   cursor: "pointer",
//                                   color: T.textFaint,
//                                   padding: 0,
//                                 }}
//                               >
//                                 <X size={13} />
//                               </button>
//                             </div>
//                           )}

//                           <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginTop: 2 }}>
//                             {col.key !== "assigned" ? (
//                               <button
//                                 type="button"
//                                 onClick={() =>
//                                   moveTaskToStage(taskId, col.key === "done" ? "ongoing" : "assigned")
//                                 }
//                                 style={{
//                                   flex: 1,
//                                   padding: "5px 8px",
//                                   borderRadius: 7,
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.textSoft,
//                                   fontSize: 11,
//                                   fontWeight: 600,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   gap: 4,
//                                 }}
//                               >
//                                 <ArrowLeft size={12} /> {col.key === "done" ? "Ongoing" : "Assigned"}
//                               </button>
//                             ) : (
//                               <div />
//                             )}

//                             {col.key !== "done" && (
//                               <button
//                                 type="button"
//                                 onClick={() =>
//                                   moveTaskToStage(taskId, col.key === "assigned" ? "ongoing" : "done")
//                                 }
//                                 style={{
//                                   flex: 1,
//                                   padding: "5px 8px",
//                                   borderRadius: 7,
//                                   border: "none",
//                                   background: col.accent,
//                                   color: "#fff",
//                                   fontSize: 11,
//                                   fontWeight: 600,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   gap: 4,
//                                 }}
//                               >
//                                 {col.key === "assigned" ? "Ongoing" : "Done"} <ArrowRight size={12} />
//                               </button>
//                             )}
//                           </div>
//                         </div>
//                       );
//                     })}
//                   </div>
//                 )}
//               </div>
//             );
//           })}
//         </div>
//       </section>

//       {/* EDIT TASK MODAL */}
//       {editingTask && (
//         <div
//           onClick={() => {
//             setEditingTask(null);
//             setNewReasonInput("");
//           }}
//           style={{
//             position: "fixed",
//             inset: 0,
//             background: "rgba(0,0,0,0.55)",
//             backdropFilter: "blur(4px)",
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "center",
//             zIndex: 1000,
//             padding: 16,
//           }}
//         >
//           <div
//             onClick={(e) => e.stopPropagation()}
//             style={cardStyle({
//               width: "100%",
//               maxWidth: 540,
//               maxHeight: "90vh",
//               overflowY: "auto",
//               padding: 22,
//               background: T.surface,
//               border: `1px solid ${T.border}`,
//             })}
//           >
//             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
//               <h3 style={{ fontFamily: displayFont, fontSize: 17, fontWeight: 700, margin: 0, color: T.text }}>
//                 Edit Task ({editingTask.id || editingTask._id?.slice(-6)})
//               </h3>
//               <button
//                 type="button"
//                 onClick={() => {
//                   setEditingTask(null);
//                   setNewReasonInput("");
//                 }}
//                 style={{
//                   border: "none",
//                   background: T.bg,
//                   borderRadius: "50%",
//                   width: 30,
//                   height: 30,
//                   cursor: "pointer",
//                   display: "flex",
//                   alignItems: "center",
//                   justifyContent: "center",
//                   color: T.textSoft,
//                 }}
//               >
//                 <X size={16} />
//               </button>
//             </div>

//             <form onSubmit={handleSaveEditedTask} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name</label>
//                 {editClientMode === "select" ? (
//                   <select
//                     value={editingTask.clientName}
//                     onChange={(e) => {
//                       if (e.target.value === "__CUSTOM__") {
//                         setEditClientMode("custom");
//                         setEditingTask({ ...editingTask, clientName: "" });
//                       } else {
//                         setEditingTask({ ...editingTask, clientName: e.target.value });
//                       }
//                     }}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     {clientOptions.map((c) => (
//                       <option key={c} value={c}>
//                         {c}
//                       </option>
//                     ))}
//                     <option value="__CUSTOM__">+ Custom Client Name...</option>
//                   </select>
//                 ) : (
//                   <div style={{ display: "flex", gap: 6 }}>
//                     <input
//                       type="text"
//                       required
//                       value={editingTask.clientName}
//                       onChange={(e) => setEditingTask({ ...editingTask, clientName: e.target.value })}
//                       style={{
//                         flex: 1,
//                         padding: "9px 12px",
//                         borderRadius: 9,
//                         border: `1px solid ${T.primary}`,
//                         background: T.bg,
//                         color: T.text,
//                         fontSize: 13,
//                       }}
//                     />
//                     <button
//                       type="button"
//                       onClick={() => setEditClientMode("select")}
//                       style={{
//                         padding: "0 10px",
//                         borderRadius: 8,
//                         border: `1px solid ${T.border}`,
//                         background: T.surface,
//                         fontSize: 11.5,
//                         cursor: "pointer",
//                       }}
//                     >
//                       List
//                     </button>
//                   </div>
//                 )}
//               </div>

//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
//                 <input
//                   type="text"
//                   required
//                   value={editingTask.title}
//                   onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
//                   style={{
//                     padding: "9px 12px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.text,
//                     fontSize: 13,
//                   }}
//                 />
//               </div>

//               <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assigned Employee</label>
//                   <select
//                     value={editingTask.assignedToEmail || editingTask.assignedToName}
//                     onChange={(e) => {
//                       const val = e.target.value;
//                       const match = assigneeOptions.find(
//                         (o) => o.email === val || o.name === val
//                       );
//                       setEditingTask({
//                         ...editingTask,
//                         assignedToEmail: match ? match.email : val,
//                         assignedToName: match ? match.name : val,
//                       });
//                     }}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     {assigneeOptions.map((emp) => (
//                       <option key={emp.email || emp.id} value={emp.email || emp.name}>
//                         {emp.name}
//                       </option>
//                     ))}
//                   </select>
//                 </div>

//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Status</label>
//                   <select
//                     value={editingTask.status}
//                     onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     <option value="assigned">Assigned</option>
//                     <option value="ongoing">Ongoing</option>
//                     <option value="done">Done</option>
//                   </select>
//                 </div>
//               </div>

//               <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
//                   <select
//                     value={editingTask.priority}
//                     onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     <option value="High">High</option>
//                     <option value="Medium">Medium</option>
//                     <option value="Low">Low</option>
//                   </select>
//                 </div>

//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date</label>
//                   <input
//                     type="date"
//                     value={editingTask.dueDate || ""}
//                     onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   />
//                 </div>
//               </div>

//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Description / Notes</label>
//                 <textarea
//                   rows={3}
//                   value={editingTask.description || ""}
//                   onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
//                   style={{
//                     padding: "9px 12px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.text,
//                     fontFamily: bodyFont,
//                     fontSize: 13,
//                     outline: "none",
//                     resize: "vertical",
//                     minHeight: 76,
//                     lineHeight: 1.45,
//                   }}
//                 />
//               </div>

//               {/* Edit Reasons Section (Max 5) */}
//               <div
//                 style={{
//                   background: T.bg,
//                   border: `1px solid ${T.border}`,
//                   borderRadius: 10,
//                   padding: 12,
//                   display: "flex",
//                   flexDirection: "column",
//                   gap: 8,
//                 }}
//               >
//                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
//                   <label style={{ fontSize: 12, fontWeight: 700, color: T.text }}>
//                     Edit Reasons / New Descriptions
//                   </label>
//                   <span style={{ fontFamily: monoFont, fontSize: 11, fontWeight: 700, color: T.primary }}>
//                     {modalReasons.length}/{MAX_EDIT_REASONS} Reasons
//                   </span>
//                 </div>

//                 <div style={{ display: "flex", gap: 6 }}>
//                   <input
//                     type="text"
//                     disabled={!canAddMoreReasons}
//                     placeholder={
//                       canAddMoreReasons
//                         ? `Add Reason ${modalReasons.length + 1} (e.g. Client requested revision)...`
//                         : "Max 5 reasons reached"
//                     }
//                     value={newReasonInput}
//                     onChange={(e) => setNewReasonInput(e.target.value)}
//                     style={{
//                       flex: 1,
//                       padding: "8px 10px",
//                       borderRadius: 8,
//                       border: `1px solid ${T.border}`,
//                       background: canAddMoreReasons ? T.surface : T.bg,
//                       color: T.text,
//                       fontSize: 12.5,
//                     }}
//                   />
//                   <button
//                     type="button"
//                     disabled={!canAddMoreReasons || !newReasonInput.trim()}
//                     onClick={handleAddReasonInModal}
//                     style={{
//                       ...primaryBtn,
//                       padding: "8px 12px",
//                       fontSize: 12,
//                       opacity: !canAddMoreReasons || !newReasonInput.trim() ? 0.5 : 1,
//                     }}
//                   >
//                     + Add
//                   </button>
//                 </div>

//                 {modalReasons.length > 0 && (
//                   <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
//                     {modalReasons.map((r, idx) => (
//                       <div
//                         key={idx}
//                         style={{
//                           background: T.surface,
//                           border: `1px solid ${T.border}`,
//                           borderRadius: 8,
//                           padding: "7px 10px",
//                           display: "flex",
//                           justifyContent: "space-between",
//                           alignItems: "center",
//                           gap: 8,
//                           fontSize: 12,
//                         }}
//                       >
//                         <div>
//                           <b style={{ color: T.primary }}>Reason {idx + 1}:</b> {r.text}
//                           {r.addedBy && (
//                             <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginLeft: 6 }}>
//                               ({r.addedBy})
//                             </span>
//                           )}
//                         </div>
//                         <button
//                           type="button"
//                           onClick={() => handleRemoveReasonInModal(idx)}
//                           style={{
//                             border: "none",
//                             background: "transparent",
//                             color: T.bad,
//                             cursor: "pointer",
//                             padding: 2,
//                           }}
//                         >
//                           <X size={13} />
//                         </button>
//                       </div>
//                     ))}
//                   </div>
//                 )}
//               </div>

//               <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
//                 <button
//                   type="button"
//                   onClick={() => {
//                     setEditingTask(null);
//                     setNewReasonInput("");
//                   }}
//                   style={{
//                     padding: "9px 14px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.textSoft,
//                     fontWeight: 600,
//                     fontSize: 13,
//                     cursor: "pointer",
//                   }}
//                 >
//                   Cancel
//                 </button>
//                 <button type="submit" style={{ ...primaryBtn, padding: "9px 18px" }}>
//                   Save Changes
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }


// *************************************************************************************************************************


// import React, { useState, useEffect, useCallback, useMemo } from "react";
// import {
//   Plus,
//   GripVertical,
//   ArrowRight,
//   ArrowLeft,
//   CheckCircle2,
//   Clock,
//   ListTodo,
//   UserCheck,
//   RefreshCw,
//   X,
//   Building2,
//   Pencil,
//   Trash2,
//   Calendar,
//   Filter,
// } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
// import { apiRequest } from "../api";

// export const TASKS_STORAGE_KEY = "dw_crm_tasks_board_v1";
// const MAX_EDIT_REASONS = 5;

// const DEFAULT_CLIENTS = [
//   "DR.Rajendra Bansal",
//   "Vedoz",
//   "Archerior",
//   "Archana Hospital",
//   "NIKKI'S PRIDE",
//   "Nanuwala",
//   "Mgckart",
//   "Induli",
//   "Tazafal",
//   "Mittal",
//   "TokuMoku",
//   "Hayat",
//   "Brother's Dhaba khatu",
//   "Brother's Dhaba Kukas",
//   "Jinee",
//   "Brother's Dhaba Mahua",
//   "Buffet house",
// ];

// const COLUMNS = [
//   { key: "assigned", title: "Assigned", Icon: ListTodo, accent: T.primary, soft: T.bg },
//   { key: "ongoing", title: "Ongoing", Icon: Clock, accent: T.warn, soft: T.warnSoft },
//   { key: "done", title: "Done", Icon: CheckCircle2, accent: T.good, soft: T.goodSoft },
// ];

// const PRIORITY_STYLE = {
//   High: { color: T.bad, bg: T.badSoft },
//   Medium: { color: T.warn, bg: T.warnSoft },
//   Low: { color: T.primary, bg: T.bg },
// };

// export const getTaskId = (task) => task?._id || task?.id;

// const getInitialLetter = (name) => {
//   const clean = String(name || "").trim();
//   return clean ? clean.charAt(0).toUpperCase() : "U";
// };

// export const getLocalDateStr = (offsetDays = 0) => {
//   const d = new Date();
//   d.setDate(d.getDate() + offsetDays);
//   const year = d.getFullYear();
//   const month = String(d.getMonth() + 1).padStart(2, "0");
//   const day = String(d.getDate()).padStart(2, "0");
//   return `${year}-${month}-${day}`;
// };

// export const loadSavedTasks = () => {
//   try {
//     const raw = localStorage.getItem(TASKS_STORAGE_KEY);
//     if (!raw) return [];
//     const parsed = JSON.parse(raw);
//     return Array.isArray(parsed) ? parsed : [];
//   } catch {
//     return [];
//   }
// };

// export const saveTasksToStorage = (tasks) => {
//   try {
//     localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
//     window.dispatchEvent(new Event("dw_tasks_updated"));
//   } catch {
//     // ignore storage errors
//   }
// };

// export const fetchTasksFromApi = async () => {
//   const data = await apiRequest("/tasks");
//   return Array.isArray(data) ? data : Array.isArray(data?.tasks) ? data.tasks : [];
// };

// export default function TaskManagerPage({ currentUser, searchQuery = "" }) {
//   const [employees, setEmployees] = useState([]);
//   const [loadingEmp, setLoadingEmp] = useState(false);
//   const [loadingTasks, setLoadingTasks] = useState(false);

//   const [tasks, setTasks] = useState(loadSavedTasks);

//   const [title, setTitle] = useState("");
//   const [description, setDescription] = useState("");
//   const [priority, setPriority] = useState("Medium");
//   const [dueDate, setDueDate] = useState("");
//   const [assigneeEmail, setAssigneeEmail] = useState("");
//   const [selectedClientOption, setSelectedClientOption] = useState(DEFAULT_CLIENTS[0]);
//   const [customClientName, setCustomClientName] = useState("");

//   const [dateFilterMode, setDateFilterMode] = useState("all");
//   const [customFilterDate, setCustomFilterDate] = useState(getLocalDateStr(0));
//   const [clientFilter, setClientFilter] = useState("ALL");
//   const [employeeFilter, setEmployeeFilter] = useState("ALL");
//   const [dueDateFilter, setDueDateFilter] = useState("");
//   const [priorityFilter, setPriorityFilter] = useState("ALL");

//   const [editingTask, setEditingTask] = useState(null);
//   const [editClientMode, setEditClientMode] = useState("select");
//   const [newReasonInput, setNewReasonInput] = useState("");

//   const [draggedTaskId, setDraggedTaskId] = useState(null);
//   const [dragOverCol, setDragOverCol] = useState(null);
//   const [activeMoverPopup, setActiveMoverPopup] = useState(null);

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
//     const syncFromStorage = () => {
//       setTasks(loadSavedTasks());
//     };
//     window.addEventListener("storage", syncFromStorage);
//     window.addEventListener("dw_tasks_updated", syncFromStorage);
//     return () => {
//       window.removeEventListener("storage", syncFromStorage);
//       window.removeEventListener("dw_tasks_updated", syncFromStorage);
//     };
//   }, []);

//   const fetchEmployees = useCallback(async () => {
//     try {
//       setLoadingEmp(true);
//       const data = await apiRequest("/employees");
//       const list = Array.isArray(data) ? data : [];
//       setEmployees(list);
//       if (list.length > 0 && !assigneeEmail) {
//         setAssigneeEmail(list[0].email || list[0]._id || "");
//       }
//     } catch {
//       setEmployees([]);
//     } finally {
//       setLoadingEmp(false);
//     }
//   }, [assigneeEmail]);

//   useEffect(() => {
//     fetchEmployees();
//   }, [fetchEmployees]);

//   const clientOptions = useMemo(() => {
//     const set = new Set(DEFAULT_CLIENTS);
//     tasks.forEach((t) => {
//       if (t.clientName && String(t.clientName).trim()) {
//         set.add(String(t.clientName).trim());
//       }
//     });
//     return Array.from(set);
//   }, [tasks]);

//   const employeeFilterOptions = useMemo(() => {
//     const map = new Map();
//     tasks.forEach((t) => {
//       const label = String(t.assignedToName || t.assignedToEmail || "").trim();
//       if (!label) return;
//       const key = String(t.assignedToEmail || label).trim().toLowerCase();
//       if (!map.has(key)) map.set(key, label);
//     });
//     return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
//   }, [tasks]);

//   const assigneeOptions = useMemo(() => {
//     const map = new Map();

//     if (currentUser?.email) {
//       map.set(currentUser.email.toLowerCase(), {
//         id: currentUser._id || currentUser.email,
//         name: currentUser.name || currentUser.email,
//         email: currentUser.email,
//         role: currentUser.role || "User",
//         department: currentUser.department || "",
//       });
//     }

//     employees.forEach((emp) => {
//       const key = (emp.email || emp._id || "").toLowerCase();
//       if (!key) return;
//       map.set(key, {
//         id: emp._id || emp.email,
//         name: emp.name || emp.email,
//         email: emp.email || "",
//         role: emp.designation || emp.role || "Employee",
//         department: emp.department || "",
//       });
//     });

//     return Array.from(map.values());
//   }, [employees, currentUser]);

//   const handleCreateTask = async (e) => {
//     e.preventDefault();
//     if (!title.trim()) return;

//     const finalClient =
//       selectedClientOption === "__CUSTOM__"
//         ? customClientName.trim() || "General Client"
//         : selectedClientOption;

//     const chosen =
//       assigneeOptions.find(
//         (opt) =>
//           (opt.email && opt.email.toLowerCase() === assigneeEmail.toLowerCase()) ||
//           String(opt.id) === String(assigneeEmail)
//       ) ||
//       assigneeOptions[0] || {
//         name: actorName,
//         email: actorEmail,
//         role: actorRole,
//       };

//     const payload = {
//       clientName: finalClient,
//       title: title.trim(),
//       description: description.trim(),
//       editReasons: [],
//       priority,
//       dueDate: dueDate || "",
//       createdDate: getLocalDateStr(0),
//       status: "assigned",
//       postingStage: "assigned",
//       assignedToName: chosen.name,
//       assignedToEmail: chosen.email,
//       assignedToRole: chosen.role,
//       createdByName: actorName,
//       createdByEmail: actorEmail,
//     };

//     try {
//       const res = await apiRequest("/tasks", "POST", payload);
//       const created = res?.task || { ...payload, id: `TSK-${Date.now().toString().slice(-6)}` };
//       setTasks((prev) => {
//         const next = [created, ...prev];
//         saveTasksToStorage(next);
//         return next;
//       });
//     } catch (err) {
//       alert("Backend me task save nahi ho paya: " + err.message);
//       const fallbackTask = {
//         ...payload,
//         id: `TSK-${Date.now().toString().slice(-6)}`,
//         createdAt: new Date().toISOString(),
//       };
//       setTasks((prev) => {
//         const next = [fallbackTask, ...prev];
//         saveTasksToStorage(next);
//         return next;
//       });
//     }

//     setTitle("");
//     setDescription("");
//     setDueDate("");
//     setPriority("Medium");
//     if (selectedClientOption === "__CUSTOM__") {
//       setSelectedClientOption(finalClient);
//       setCustomClientName("");
//     }
//   };

//   const moveTaskToStage = async (taskId, nextStage) => {
//     const target = tasks.find((t) => getTaskId(t) === taskId);
//     if (!target || target.status === nextStage) return;

//     const shouldRecordMover = nextStage === "ongoing" || nextStage === "done";
//     const nextPostingStage =
//       nextStage === "done"
//         ? target.postingStage === "posting"
//           ? "posting"
//           : "received"
//         : "assigned";

//     const updatedFields = {
//       status: nextStage,
//       postingStage: nextPostingStage,
//       movedByName: shouldRecordMover ? actorName : target.movedByName || "",
//       movedByEmail: shouldRecordMover ? actorEmail : target.movedByEmail || "",
//       movedByRole: shouldRecordMover ? actorRole : target.movedByRole || "",
//       movedAt: shouldRecordMover ? new Date().toLocaleString("en-IN") : target.movedAt || "",
//     };

//     setTasks((prev) => {
//       const next = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
//       saveTasksToStorage(next);
//       return next;
//     });
//     setActiveMoverPopup(null);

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

//   const openEditModal = (task) => {
//     const existsInOptions = clientOptions.includes(task.clientName);
//     setEditClientMode(existsInOptions ? "select" : "custom");
//     setNewReasonInput("");
//     setEditingTask({
//       ...task,
//       editReasons: Array.isArray(task.editReasons) ? task.editReasons.slice(0, MAX_EDIT_REASONS) : [],
//       _editId: getTaskId(task),
//     });
//   };

//   const handleAddReasonInModal = () => {
//     if (!editingTask) return;
//     const trimmed = newReasonInput.trim();
//     if (!trimmed) return;
//     const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
//     if (currentReasons.length >= MAX_EDIT_REASONS) return;

//     const nextReasons = [
//       ...currentReasons,
//       {
//         text: trimmed,
//         addedBy: actorName,
//         addedAt: new Date().toLocaleString("en-IN"),
//       },
//     ];
//     setEditingTask({ ...editingTask, editReasons: nextReasons });
//     setNewReasonInput("");
//   };

//   const handleRemoveReasonInModal = (idx) => {
//     if (!editingTask) return;
//     const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
//     setEditingTask({
//       ...editingTask,
//       editReasons: currentReasons.filter((_, i) => i !== idx),
//     });
//   };

//   const handleSaveEditedTask = async (e) => {
//     e.preventDefault();
//     if (!editingTask || !editingTask.title.trim()) return;

//     const editId = editingTask._editId || getTaskId(editingTask);
//     const chosenEmp = assigneeOptions.find(
//       (opt) =>
//         (opt.email && opt.email.toLowerCase() === (editingTask.assignedToEmail || "").toLowerCase()) ||
//         opt.name === editingTask.assignedToName
//     );

//     const nextPostingStage =
//       editingTask.status === "done"
//         ? editingTask.postingStage === "posting"
//           ? "posting"
//           : "received"
//         : "assigned";

//     let finalReasons = Array.isArray(editingTask.editReasons)
//       ? editingTask.editReasons.slice(0, MAX_EDIT_REASONS)
//       : [];

//     if (newReasonInput.trim() && finalReasons.length < MAX_EDIT_REASONS) {
//       finalReasons = [
//         ...finalReasons,
//         {
//           text: newReasonInput.trim(),
//           addedBy: actorName,
//           addedAt: new Date().toLocaleString("en-IN"),
//         },
//       ];
//     }

//     const updatedPayload = {
//       clientName: (editingTask.clientName || "").trim() || "General Client",
//       title: editingTask.title.trim(),
//       description: (editingTask.description || "").trim(),
//       editReasons: finalReasons,
//       priority: editingTask.priority || "Medium",
//       dueDate: editingTask.dueDate || "",
//       status: editingTask.status,
//       postingStage: nextPostingStage,
//       assignedToName: chosenEmp ? chosenEmp.name : editingTask.assignedToName,
//       assignedToEmail: chosenEmp ? chosenEmp.email : editingTask.assignedToEmail,
//       assignedToRole: chosenEmp ? chosenEmp.role : editingTask.assignedToRole,
//     };

//     setTasks((prev) => {
//       const next = prev.map((t) => (getTaskId(t) === editId ? { ...t, ...updatedPayload } : t));
//       saveTasksToStorage(next);
//       return next;
//     });
//     setEditingTask(null);
//     setNewReasonInput("");

//     if (editingTask._id) {
//       try {
//         const res = await apiRequest(`/tasks/${editingTask._id}`, "PUT", updatedPayload);
//         if (res?.task) {
//           setTasks((prev) => {
//             const next = prev.map((t) => (getTaskId(t) === editId ? res.task : t));
//             saveTasksToStorage(next);
//             return next;
//           });
//         }
//       } catch {
//         // local state already updated
//       }
//     }
//   };

//   const handleDeleteTask = async (task) => {
//     const taskId = getTaskId(task);
//     if (!window.confirm(`Kya aap "${task.title}" task ko delete karna chahte hain?`)) return;

//     setTasks((prev) => {
//       const next = prev.filter((t) => getTaskId(t) !== taskId);
//       saveTasksToStorage(next);
//       return next;
//     });
//     if (activeMoverPopup && getTaskId(activeMoverPopup) === taskId) {
//       setActiveMoverPopup(null);
//     }

//     if (task._id) {
//       try {
//         await apiRequest(`/tasks/${task._id}`, "DELETE");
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

//   const handleDragOver = (e, colKey) => {
//     e.preventDefault();
//     e.dataTransfer.dropEffect = "move";
//     if (dragOverCol !== colKey) {
//       setDragOverCol(colKey);
//     }
//   };

//   const handleDrop = (e, colKey) => {
//     e.preventDefault();
//     const idFromTransfer = e.dataTransfer.getData("text/plain");
//     const targetId = idFromTransfer || draggedTaskId;
//     if (targetId) {
//       moveTaskToStage(targetId, colKey);
//     }
//     setDraggedTaskId(null);
//     setDragOverCol(null);
//   };

//   const todayStr = getLocalDateStr(0);
//   const yesterdayStr = getLocalDateStr(-1);

//   const filteredTasks = tasks.filter((t) => {
//     const taskDate = t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
//     if (dateFilterMode === "today" && taskDate !== todayStr) return false;
//     if (dateFilterMode === "yesterday" && taskDate !== yesterdayStr) return false;
//     if (dateFilterMode === "custom" && customFilterDate && taskDate !== customFilterDate) {
//       return false;
//     }

//     if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) {
//       return false;
//     }

//     if (employeeFilter !== "ALL") {
//       const empKey = String(t.assignedToEmail || t.assignedToName || "").trim().toLowerCase();
//       if (empKey !== employeeFilter) return false;
//     }

//     if (dueDateFilter && (t.dueDate || "") !== dueDateFilter) {
//       return false;
//     }

//     if (priorityFilter !== "ALL" && (t.priority || "Medium") !== priorityFilter) {
//       return false;
//     }

//     const q = searchQuery.trim().toLowerCase();
//     if (!q) return true;
//     return (
//       (t.title || "").toLowerCase().includes(q) ||
//       (t.clientName || "").toLowerCase().includes(q) ||
//       (t.description || "").toLowerCase().includes(q) ||
//       (t.assignedToName || "").toLowerCase().includes(q) ||
//       (t.movedByName || "").toLowerCase().includes(q)
//     );
//   });

//   const modalReasons = Array.isArray(editingTask?.editReasons) ? editingTask.editReasons : [];
//   const canAddMoreReasons = modalReasons.length < MAX_EDIT_REASONS;

//   return (
//     <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
//       <div
//         style={{
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           marginBottom: 20,
//           flexWrap: "wrap",
//           gap: 10,
//         }}
//       >
//         <PageHeader
//           title="Task Board & Assignment"
//           subtitle="Tasks create, assign, edit, delete aur date-wise track karein"
//         />
//         <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
//           <button
//             type="button"
//             onClick={loadTasks}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.text,
//               border: `1px solid ${T.border}`,
//               display: "flex",
//               alignItems: "center",
//               gap: 6,
//             }}
//           >
//             <RefreshCw size={14} /> {loadingTasks ? "Syncing..." : "Sync Tasks"}
//           </button>
//           <button
//             type="button"
//             onClick={fetchEmployees}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.text,
//               border: `1px solid ${T.border}`,
//               display: "flex",
//               alignItems: "center",
//               gap: 6,
//             }}
//           >
//             <RefreshCw size={14} /> {loadingEmp ? "Loading..." : "Refresh Employees"}
//           </button>
//         </div>
//       </div>

//       <section style={cardStyle({ padding: 20, marginBottom: 22, border: `1px solid ${T.border}` })}>
//         <div
//           style={{
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "space-between",
//             marginBottom: 14,
//             flexWrap: "wrap",
//             gap: 8,
//           }}
//         >
//           <div>
//             <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
//               1. Create & Assign New Task
//             </h2>
//             <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
//               Admin ya employee kisi bhi client ke liye task assign kar sakte hain
//             </p>
//           </div>
//           <span
//             style={{
//               fontFamily: monoFont,
//               fontSize: 11,
//               color: T.primary,
//               background: T.bg,
//               border: `1px solid ${T.border}`,
//               padding: "4px 10px",
//               borderRadius: 999,
//             }}
//           >
//             By: {actorName}
//           </span>
//         </div>

//         <form
//           onSubmit={handleCreateTask}
//           style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}
//         >
//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name *</label>
//             <select
//               value={selectedClientOption}
//               onChange={(e) => setSelectedClientOption(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               {clientOptions.map((c) => (
//                 <option key={c} value={c}>
//                   {c}
//                 </option>
//               ))}
//               <option value="__CUSTOM__">+ Custom Client Name...</option>
//             </select>
//             {selectedClientOption === "__CUSTOM__" && (
//               <input
//                 type="text"
//                 required
//                 placeholder="Enter new client name..."
//                 value={customClientName}
//                 onChange={(e) => setCustomClientName(e.target.value)}
//                 style={{
//                   marginTop: 4,
//                   padding: "8px 11px",
//                   borderRadius: 8,
//                   border: `1px solid ${T.primary}`,
//                   background: T.surface,
//                   color: T.text,
//                   fontFamily: bodyFont,
//                   fontSize: 12.5,
//                   outline: "none",
//                 }}
//               />
//             )}
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
//             <input
//               type="text"
//               required
//               placeholder="e.g. Reel edit & carousel design"
//               value={title}
//               onChange={(e) => setTitle(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assign To (Employee)</label>
//             <select
//               value={assigneeEmail}
//               onChange={(e) => setAssigneeEmail(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               {assigneeOptions.length === 0 ? (
//                 <option value={actorName}>{actorName}</option>
//               ) : (
//                 assigneeOptions.map((emp) => (
//                   <option key={emp.email || emp.id} value={emp.email || emp.id}>
//                     {emp.name} {emp.department ? `(${emp.department})` : ""}
//                   </option>
//                 ))
//               )}
//             </select>
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
//             <select
//               value={priority}
//               onChange={(e) => setPriority(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               <option value="High">High</option>
//               <option value="Medium">Medium</option>
//               <option value="Low">Low</option>
//             </select>
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date</label>
//             <input
//               type="date"
//               value={dueDate}
//               onChange={(e) => setDueDate(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div>

//           <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Details / Notes</label>
//             <textarea
//               rows={3}
//               placeholder="Short instructions or deliverable details..."
//               value={description}
//               onChange={(e) => setDescription(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//                 resize: "vertical",
//                 minHeight: 76,
//                 lineHeight: 1.45,
//               }}
//             />
//           </div>

//           <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
//             <button
//               type="submit"
//               style={{
//                 ...primaryBtn,
//                 display: "inline-flex",
//                 alignItems: "center",
//                 gap: 6,
//                 padding: "10px 18px",
//               }}
//             >
//               <Plus size={15} /> Create & Assign Task
//             </button>
//           </div>
//         </form>
//       </section>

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
//         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1 }}>
//           <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
//             <span
//               style={{
//                 display: "inline-flex",
//                 alignItems: "center",
//                 gap: 5,
//                 fontSize: 12,
//                 fontWeight: 700,
//                 color: T.textSoft,
//                 marginRight: 2,
//               }}
//             >
//               <Calendar size={14} color={T.primary} /> Assigned Date:
//             </span>
//             {[
//               { id: "all", label: "All Dates" },
//               { id: "today", label: "Today" },
//               { id: "yesterday", label: "Yesterday (Kal)" },
//               { id: "custom", label: "Pick Date" },
//             ].map((btn) => (
//               <button
//                 key={btn.id}
//                 type="button"
//                 onClick={() => setDateFilterMode(btn.id)}
//                 style={{
//                   padding: "5px 10px",
//                   borderRadius: 8,
//                   border: `1px solid ${dateFilterMode === btn.id ? T.primary : T.border}`,
//                   background: dateFilterMode === btn.id ? T.primary : T.bg,
//                   color: dateFilterMode === btn.id ? "#fff" : T.textSoft,
//                   fontSize: 12,
//                   fontWeight: 600,
//                   cursor: "pointer",
//                 }}
//               >
//                 {btn.label}
//               </button>
//             ))}
//             {dateFilterMode === "custom" && (
//               <input
//                 type="date"
//                 value={customFilterDate}
//                 onChange={(e) => setCustomFilterDate(e.target.value)}
//                 style={{
//                   padding: "4px 9px",
//                   borderRadius: 8,
//                   border: `1px solid ${T.primary}`,
//                   background: T.surface,
//                   color: T.text,
//                   fontSize: 12,
//                 }}
//               />
//             )}
//           </div>

//           <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
//             <Filter size={14} color={T.primary} />

//             <select
//               value={clientFilter}
//               onChange={(e) => setClientFilter(e.target.value)}
//               style={{
//                 padding: "6px 10px",
//                 borderRadius: 8,
//                 border: `1px solid ${T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             >
//               <option value="ALL">All Clients ({tasks.length})</option>
//               {clientOptions.map((c) => (
//                 <option key={c} value={c}>
//                   {c}
//                 </option>
//               ))}
//             </select>

//             <select
//               value={employeeFilter}
//               onChange={(e) => setEmployeeFilter(e.target.value)}
//               style={{
//                 padding: "6px 10px",
//                 borderRadius: 8,
//                 border: `1px solid ${T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             >
//               <option value="ALL">All Employees</option>
//               {employeeFilterOptions.map((emp) => (
//                 <option key={emp.value} value={emp.value}>
//                   {emp.label}
//                 </option>
//               ))}
//             </select>

//             <input
//               type="date"
//               title="Filter by Due Date"
//               value={dueDateFilter}
//               onChange={(e) => setDueDateFilter(e.target.value)}
//               style={{
//                 padding: "5px 9px",
//                 borderRadius: 8,
//                 border: `1px solid ${dueDateFilter ? T.primary : T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             />

//             <select
//               value={priorityFilter}
//               onChange={(e) => setPriorityFilter(e.target.value)}
//               style={{
//                 padding: "6px 10px",
//                 borderRadius: 8,
//                 border: `1px solid ${T.border}`,
//                 background: T.bg,
//                 color: T.text,
//                 fontSize: 12,
//                 fontWeight: 600,
//               }}
//             >
//               <option value="ALL">All Priorities</option>
//               <option value="High">High</option>
//               <option value="Medium">Medium</option>
//               <option value="Low">Low</option>
//             </select>
//           </div>
//         </div>

//         {(dateFilterMode !== "all" ||
//           clientFilter !== "ALL" ||
//           employeeFilter !== "ALL" ||
//           dueDateFilter ||
//           priorityFilter !== "ALL") && (
//           <button
//             type="button"
//             onClick={() => {
//               setDateFilterMode("all");
//               setClientFilter("ALL");
//               setEmployeeFilter("ALL");
//               setDueDateFilter("");
//               setPriorityFilter("ALL");
//             }}
//             style={{
//               padding: "5px 10px",
//               borderRadius: 8,
//               border: `1px solid ${T.border}`,
//               background: T.surface,
//               color: T.textSoft,
//               fontSize: 12,
//               fontWeight: 600,
//               cursor: "pointer",
//             }}
//           >
//             Reset
//           </button>
//         )}
//       </div>

//       <section>
//         <div style={{ marginBottom: 12 }}>
//           <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
//             2. Task Status Board (Assigned • Ongoing • Done)
//           </h2>
//           <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
//             Drag & drop se status badlein, pencil icon se edit karein, aur done hone par Social Media Posting page me automatically sync hoga.
//           </p>
//         </div>

//         <div
//           style={{
//             display: "grid",
//             gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
//             gap: 16,
//             alignItems: "start",
//           }}
//         >
//           {COLUMNS.map((col) => {
//             const ColIcon = col.Icon;
//             const colTasks = filteredTasks.filter((t) => t.status === col.key);
//             const isOver = dragOverCol === col.key;

//             return (
//               <div
//                 key={col.key}
//                 onDragOver={(e) => handleDragOver(e, col.key)}
//                 onDragLeave={() => setDragOverCol(null)}
//                 onDrop={(e) => handleDrop(e, col.key)}
//                 style={cardStyle({
//                   padding: 14,
//                   minHeight: 360,
//                   background: isOver ? T.bg : T.surface,
//                   border: `1.5px dashed ${isOver ? col.accent : T.border}`,
//                   display: "flex",
//                   flexDirection: "column",
//                   gap: 12,
//                 })}
//               >
//                 <div
//                   style={{
//                     display: "flex",
//                     alignItems: "center",
//                     justifyContent: "space-between",
//                     paddingBottom: 10,
//                     borderBottom: `1px solid ${T.border}`,
//                   }}
//                 >
//                   <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                     <div
//                       style={{
//                         width: 28,
//                         height: 28,
//                         borderRadius: 8,
//                         background: col.soft,
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                       }}
//                     >
//                       <ColIcon size={15} color={col.accent} />
//                     </div>
//                     <span style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 14.5, color: T.text }}>
//                       {col.title}
//                     </span>
//                   </div>

//                   <span
//                     style={{
//                       fontFamily: monoFont,
//                       fontSize: 11,
//                       fontWeight: 700,
//                       color: col.accent,
//                       background: col.soft,
//                       padding: "2px 9px",
//                       borderRadius: 999,
//                     }}
//                   >
//                     {colTasks.length}
//                   </span>
//                 </div>

//                 {colTasks.length === 0 ? (
//                   <div
//                     style={{
//                       flex: 1,
//                       display: "flex",
//                       alignItems: "center",
//                       justifyContent: "center",
//                       color: T.textFaint,
//                       fontSize: 12.5,
//                       padding: "32px 12px",
//                       textAlign: "center",
//                     }}
//                   >
//                     {col.key === "assigned"
//                       ? "Is filter me koi assigned task nahi hai."
//                       : `${col.title} me task drop karein.`}
//                   </div>
//                 ) : (
//                   <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
//                     {colTasks.map((task) => {
//                       const taskId = getTaskId(task);
//                       const pStyle = PRIORITY_STYLE[task.priority] || PRIORITY_STYLE.Medium;
//                       const showMoverBadge =
//                         (task.status === "ongoing" || task.status === "done") && task.movedByName;
//                       const createdDisplay =
//                         task.createdDate || (task.createdAt ? task.createdAt.slice(0, 10) : "");
//                       const reasons = Array.isArray(task.editReasons) ? task.editReasons : [];

//                       return (
//                         <div
//                           key={taskId}
//                           draggable
//                           onDragStart={(e) => handleDragStart(e, taskId)}
//                           onDragEnd={() => {
//                             setDraggedTaskId(null);
//                             setDragOverCol(null);
//                           }}
//                           style={{
//                             background: T.bg,
//                             border: `1px solid ${T.border}`,
//                             borderRadius: 12,
//                             padding: 12,
//                             cursor: "grab",
//                             display: "flex",
//                             flexDirection: "column",
//                             gap: 8,
//                             position: "relative",
//                           }}
//                         >
//                           <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
//                             <span
//                               style={{
//                                 display: "inline-flex",
//                                 alignItems: "center",
//                                 gap: 4,
//                                 fontSize: 10.5,
//                                 fontWeight: 700,
//                                 color: T.primary,
//                                 background: T.surface,
//                                 border: `1px solid ${T.border}`,
//                                 padding: "2px 8px",
//                                 borderRadius: 999,
//                               }}
//                             >
//                               <Building2 size={11} /> {task.clientName || "General Client"}
//                             </span>

//                             <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
//                               <span
//                                 style={{
//                                   fontFamily: monoFont,
//                                   fontSize: 10,
//                                   fontWeight: 700,
//                                   color: pStyle.color,
//                                   background: pStyle.bg,
//                                   padding: "2px 7px",
//                                   borderRadius: 999,
//                                 }}
//                               >
//                                 {task.priority}
//                               </span>

//                               <button
//                                 type="button"
//                                 title="Edit Task"
//                                 onClick={() => openEditModal(task)}
//                                 style={{
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.textSoft,
//                                   borderRadius: 6,
//                                   width: 24,
//                                   height: 24,
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   cursor: "pointer",
//                                 }}
//                               >
//                                 <Pencil size={12} />
//                               </button>

//                               <button
//                                 type="button"
//                                 title="Delete Task"
//                                 onClick={() => handleDeleteTask(task)}
//                                 style={{
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.bad,
//                                   borderRadius: 6,
//                                   width: 24,
//                                   height: 24,
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   cursor: "pointer",
//                                 }}
//                               >
//                                 <Trash2 size={12} />
//                               </button>
//                             </div>
//                           </div>

//                           <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                             <GripVertical size={14} color={T.textFaint} style={{ flexShrink: 0 }} />
//                             <span
//                               style={{
//                                 fontFamily: displayFont,
//                                 fontWeight: 700,
//                                 fontSize: 13.5,
//                                 color: T.text,
//                                 wordBreak: "break-word",
//                               }}
//                             >
//                               {task.title}
//                             </span>
//                           </div>

//                           {task.description && (
//                             <p
//                               style={{
//                                 margin: 0,
//                                 fontSize: 12,
//                                 color: T.textSoft,
//                                 lineHeight: 1.45,
//                                 whiteSpace: "pre-wrap",
//                                 wordBreak: "break-word",
//                               }}
//                             >
//                               {task.description}
//                             </p>
//                           )}

//                           {reasons.length > 0 && (
//                             <div
//                               style={{
//                                 background: T.surface,
//                                 border: `1px solid ${T.border}`,
//                                 borderRadius: 8,
//                                 padding: "6px 8px",
//                                 display: "flex",
//                                 flexDirection: "column",
//                                 gap: 3,
//                               }}
//                             >
//                               {reasons.map((r, i) => (
//                                 <div key={i} style={{ fontSize: 11, color: T.textSoft, lineHeight: 1.35 }}>
//                                   <b style={{ color: T.primary }}>Reason {i + 1}:</b> {r.text}
//                                 </div>
//                               ))}
//                             </div>
//                           )}

//                           <div
//                             style={{
//                               display: "flex",
//                               alignItems: "center",
//                               justifyContent: "space-between",
//                               gap: 8,
//                               fontSize: 11.5,
//                               color: T.textSoft,
//                               borderTop: `1px solid ${T.border}`,
//                               paddingTop: 8,
//                               flexWrap: "wrap",
//                             }}
//                           >
//                             <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
//                               <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
//                                 <UserCheck size={13} color={T.primary} />
//                                 <span>
//                                   <b>{task.assignedToName}</b>
//                                 </span>
//                               </div>
//                               {createdDisplay && (
//                                 <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint }}>
//                                   Assigned: {createdDisplay}
//                                 </span>
//                               )}
//                             </div>

//                             <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                               {task.dueDate && (
//                                 <span style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint }}>
//                                   Due: {task.dueDate}
//                                 </span>
//                               )}

//                               {showMoverBadge && (
//                                 <button
//                                   type="button"
//                                   title="Tap to see who moved this task"
//                                   onClick={(e) => {
//                                     e.stopPropagation();
//                                     setActiveMoverPopup((prev) =>
//                                       prev && getTaskId(prev) === taskId ? null : task
//                                     );
//                                   }}
//                                   style={{
//                                     width: 24,
//                                     height: 24,
//                                     borderRadius: "50%",
//                                     border: "none",
//                                     background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
//                                     color: "#fff",
//                                     fontFamily: displayFont,
//                                     fontWeight: 700,
//                                     fontSize: 11.5,
//                                     cursor: "pointer",
//                                     display: "inline-flex",
//                                     alignItems: "center",
//                                     justifyContent: "center",
//                                     flexShrink: 0,
//                                   }}
//                                 >
//                                   {getInitialLetter(task.movedByName)}
//                                 </button>
//                               )}
//                             </div>
//                           </div>

//                           {activeMoverPopup && getTaskId(activeMoverPopup) === taskId && showMoverBadge && (
//                             <div
//                               style={{
//                                 background: T.surface,
//                                 border: `1px solid ${T.primary}`,
//                                 borderRadius: 9,
//                                 padding: "8px 10px",
//                                 fontSize: 11.5,
//                                 color: T.text,
//                                 boxShadow: T.shadowSm,
//                                 display: "flex",
//                                 justifyContent: "space-between",
//                                 alignItems: "flex-start",
//                                 gap: 8,
//                               }}
//                             >
//                               <div>
//                                 <div>
//                                   Moved to <b>{task.status.toUpperCase()}</b> by{" "}
//                                   <b style={{ color: T.primary }}>{task.movedByName}</b>
//                                 </div>
//                                 {task.movedAt && (
//                                   <div style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginTop: 2 }}>
//                                     {task.movedAt}
//                                   </div>
//                                 )}
//                               </div>
//                               <button
//                                 type="button"
//                                 onClick={() => setActiveMoverPopup(null)}
//                                 style={{
//                                   background: "transparent",
//                                   border: "none",
//                                   cursor: "pointer",
//                                   color: T.textFaint,
//                                   padding: 0,
//                                 }}
//                               >
//                                 <X size={13} />
//                               </button>
//                             </div>
//                           )}

//                           <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginTop: 2 }}>
//                             {col.key !== "assigned" ? (
//                               <button
//                                 type="button"
//                                 onClick={() =>
//                                   moveTaskToStage(taskId, col.key === "done" ? "ongoing" : "assigned")
//                                 }
//                                 style={{
//                                   flex: 1,
//                                   padding: "5px 8px",
//                                   borderRadius: 7,
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.textSoft,
//                                   fontSize: 11,
//                                   fontWeight: 600,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   gap: 4,
//                                 }}
//                               >
//                                 <ArrowLeft size={12} /> {col.key === "done" ? "Ongoing" : "Assigned"}
//                               </button>
//                             ) : (
//                               <div />
//                             )}

//                             {col.key !== "done" && (
//                               <button
//                                 type="button"
//                                 onClick={() =>
//                                   moveTaskToStage(taskId, col.key === "assigned" ? "ongoing" : "done")
//                                 }
//                                 style={{
//                                   flex: 1,
//                                   padding: "5px 8px",
//                                   borderRadius: 7,
//                                   border: "none",
//                                   background: col.accent,
//                                   color: "#fff",
//                                   fontSize: 11,
//                                   fontWeight: 600,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   gap: 4,
//                                 }}
//                               >
//                                 {col.key === "assigned" ? "Ongoing" : "Done"} <ArrowRight size={12} />
//                               </button>
//                             )}
//                           </div>
//                         </div>
//                       );
//                     })}
//                   </div>
//                 )}
//               </div>
//             );
//           })}
//         </div>
//       </section>

//       {/* EDIT TASK MODAL */}
//       {editingTask && (
//         <div
//           onClick={() => {
//             setEditingTask(null);
//             setNewReasonInput("");
//           }}
//           style={{
//             position: "fixed",
//             inset: 0,
//             background: "rgba(0,0,0,0.55)",
//             backdropFilter: "blur(4px)",
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "center",
//             zIndex: 1000,
//             padding: 16,
//           }}
//         >
//           <div
//             onClick={(e) => e.stopPropagation()}
//             style={cardStyle({
//               width: "100%",
//               maxWidth: 540,
//               maxHeight: "90vh",
//               overflowY: "auto",
//               padding: 22,
//               background: T.surface,
//               border: `1px solid ${T.border}`,
//             })}
//           >
//             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
//               <h3 style={{ fontFamily: displayFont, fontSize: 17, fontWeight: 700, margin: 0, color: T.text }}>
//                 Edit Task ({editingTask.id || editingTask._id?.slice(-6)})
//               </h3>
//               <button
//                 type="button"
//                 onClick={() => {
//                   setEditingTask(null);
//                   setNewReasonInput("");
//                 }}
//                 style={{
//                   border: "none",
//                   background: T.bg,
//                   borderRadius: "50%",
//                   width: 30,
//                   height: 30,
//                   cursor: "pointer",
//                   display: "flex",
//                   alignItems: "center",
//                   justifyContent: "center",
//                   color: T.textSoft,
//                 }}
//               >
//                 <X size={16} />
//               </button>
//             </div>

//             <form onSubmit={handleSaveEditedTask} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name</label>
//                 {editClientMode === "select" ? (
//                   <select
//                     value={editingTask.clientName}
//                     onChange={(e) => {
//                       if (e.target.value === "__CUSTOM__") {
//                         setEditClientMode("custom");
//                         setEditingTask({ ...editingTask, clientName: "" });
//                       } else {
//                         setEditingTask({ ...editingTask, clientName: e.target.value });
//                       }
//                     }}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     {clientOptions.map((c) => (
//                       <option key={c} value={c}>
//                         {c}
//                       </option>
//                     ))}
//                     <option value="__CUSTOM__">+ Custom Client Name...</option>
//                   </select>
//                 ) : (
//                   <div style={{ display: "flex", gap: 6 }}>
//                     <input
//                       type="text"
//                       required
//                       value={editingTask.clientName}
//                       onChange={(e) => setEditingTask({ ...editingTask, clientName: e.target.value })}
//                       style={{
//                         flex: 1,
//                         padding: "9px 12px",
//                         borderRadius: 9,
//                         border: `1px solid ${T.primary}`,
//                         background: T.bg,
//                         color: T.text,
//                         fontSize: 13,
//                       }}
//                     />
//                     <button
//                       type="button"
//                       onClick={() => setEditClientMode("select")}
//                       style={{
//                         padding: "0 10px",
//                         borderRadius: 8,
//                         border: `1px solid ${T.border}`,
//                         background: T.surface,
//                         fontSize: 11.5,
//                         cursor: "pointer",
//                       }}
//                     >
//                       List
//                     </button>
//                   </div>
//                 )}
//               </div>

//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
//                 <input
//                   type="text"
//                   required
//                   value={editingTask.title}
//                   onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
//                   style={{
//                     padding: "9px 12px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.text,
//                     fontSize: 13,
//                   }}
//                 />
//               </div>

//               <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assigned Employee</label>
//                   <select
//                     value={editingTask.assignedToEmail || editingTask.assignedToName}
//                     onChange={(e) => {
//                       const val = e.target.value;
//                       const match = assigneeOptions.find(
//                         (o) => o.email === val || o.name === val
//                       );
//                       setEditingTask({
//                         ...editingTask,
//                         assignedToEmail: match ? match.email : val,
//                         assignedToName: match ? match.name : val,
//                       });
//                     }}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     {assigneeOptions.map((emp) => (
//                       <option key={emp.email || emp.id} value={emp.email || emp.name}>
//                         {emp.name}
//                       </option>
//                     ))}
//                   </select>
//                 </div>

//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Status</label>
//                   <select
//                     value={editingTask.status}
//                     onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     <option value="assigned">Assigned</option>
//                     <option value="ongoing">Ongoing</option>
//                     <option value="done">Done</option>
//                   </select>
//                 </div>
//               </div>

//               <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
//                   <select
//                     value={editingTask.priority}
//                     onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     <option value="High">High</option>
//                     <option value="Medium">Medium</option>
//                     <option value="Low">Low</option>
//                   </select>
//                 </div>

//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date</label>
//                   <input
//                     type="date"
//                     value={editingTask.dueDate || ""}
//                     onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   />
//                 </div>
//               </div>

//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Description / Notes</label>
//                 <textarea
//                   rows={3}
//                   value={editingTask.description || ""}
//                   onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
//                   style={{
//                     padding: "9px 12px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.text,
//                     fontFamily: bodyFont,
//                     fontSize: 13,
//                     outline: "none",
//                     resize: "vertical",
//                     minHeight: 76,
//                     lineHeight: 1.45,
//                   }}
//                 />
//               </div>

//               {/* Edit Reasons Section (Max 5) */}
//               <div
//                 style={{
//                   background: T.bg,
//                   border: `1px solid ${T.border}`,
//                   borderRadius: 10,
//                   padding: 12,
//                   display: "flex",
//                   flexDirection: "column",
//                   gap: 8,
//                 }}
//               >
//                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
//                   <label style={{ fontSize: 12, fontWeight: 700, color: T.text }}>
//                     Edit Reasons / New Descriptions
//                   </label>
//                   <span style={{ fontFamily: monoFont, fontSize: 11, fontWeight: 700, color: T.primary }}>
//                     {modalReasons.length}/{MAX_EDIT_REASONS} Reasons
//                   </span>
//                 </div>

//                 <div style={{ display: "flex", gap: 6 }}>
//                   <input
//                     type="text"
//                     disabled={!canAddMoreReasons}
//                     placeholder={
//                       canAddMoreReasons
//                         ? `Add Reason ${modalReasons.length + 1} (e.g. Client requested revision)...`
//                         : "Max 5 reasons reached"
//                     }
//                     value={newReasonInput}
//                     onChange={(e) => setNewReasonInput(e.target.value)}
//                     style={{
//                       flex: 1,
//                       padding: "8px 10px",
//                       borderRadius: 8,
//                       border: `1px solid ${T.border}`,
//                       background: canAddMoreReasons ? T.surface : T.bg,
//                       color: T.text,
//                       fontSize: 12.5,
//                     }}
//                   />
//                   <button
//                     type="button"
//                     disabled={!canAddMoreReasons || !newReasonInput.trim()}
//                     onClick={handleAddReasonInModal}
//                     style={{
//                       ...primaryBtn,
//                       padding: "8px 12px",
//                       fontSize: 12,
//                       opacity: !canAddMoreReasons || !newReasonInput.trim() ? 0.5 : 1,
//                     }}
//                   >
//                     + Add
//                   </button>
//                 </div>

//                 {modalReasons.length > 0 && (
//                   <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
//                     {modalReasons.map((r, idx) => (
//                       <div
//                         key={idx}
//                         style={{
//                           background: T.surface,
//                           border: `1px solid ${T.border}`,
//                           borderRadius: 8,
//                           padding: "7px 10px",
//                           display: "flex",
//                           justifyContent: "space-between",
//                           alignItems: "center",
//                           gap: 8,
//                           fontSize: 12,
//                         }}
//                       >
//                         <div>
//                           <b style={{ color: T.primary }}>Reason {idx + 1}:</b> {r.text}
//                           {r.addedBy && (
//                             <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginLeft: 6 }}>
//                               ({r.addedBy})
//                             </span>
//                           )}
//                         </div>
//                         <button
//                           type="button"
//                           onClick={() => handleRemoveReasonInModal(idx)}
//                           style={{
//                             border: "none",
//                             background: "transparent",
//                             color: T.bad,
//                             cursor: "pointer",
//                             padding: 2,
//                           }}
//                         >
//                           <X size={13} />
//                         </button>
//                       </div>
//                     ))}
//                   </div>
//                 )}
//               </div>

//               <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
//                 <button
//                   type="button"
//                   onClick={() => {
//                     setEditingTask(null);
//                     setNewReasonInput("");
//                   }}
//                   style={{
//                     padding: "9px 14px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.textSoft,
//                     fontWeight: 600,
//                     fontSize: 13,
//                     cursor: "pointer",
//                   }}
//                 >
//                   Cancel
//                 </button>
//                 <button type="submit" style={{ ...primaryBtn, padding: "9px 18px" }}>
//                   Save Changes
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }


// ***********************************************************************************************************************************************************************************

// import React, { useState, useEffect, useCallback, useMemo } from "react";
// import {
//   Plus,
//   GripVertical,
//   ArrowRight,
//   ArrowLeft,
//   CheckCircle2,
//   Clock,
//   ListTodo,
//   UserCheck,
//   RefreshCw,
//   X,
//   Building2,
//   Pencil,
//   Trash2,
//   Calendar,
//   Filter,
// } from "lucide-react";
// import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
// import { apiRequest } from "../api";

// export const TASKS_STORAGE_KEY = "dw_crm_tasks_board_v1";
// const MAX_EDIT_REASONS = 5;

// const DEFAULT_CLIENTS = [
//   "DR.Rajendra Bansal",
//   "Vedoz",
//   "Archerior",
//   "Archana Hospital",
//   "NIKKI'S PRIDE",
//   "Nanuwala",
//   "Mgckart",
//   "Induli",
//   "Tazafal",
//   "Mittal",
//   "TokuMoku",
//   "Hayat",
//   "Brother's Dhaba khatu",
//   "Brother's Dhaba Kukas",
//   "Jinee",
//   "Brother's Dhaba Mahua",
//   "Buffet house",
// ];

// const COLUMNS = [
//   { key: "assigned", title: "Assigned", Icon: ListTodo, accent: T.primary, soft: T.bg },
//   { key: "ongoing", title: "Ongoing", Icon: Clock, accent: T.warn, soft: T.warnSoft },
//   { key: "done", title: "Done", Icon: CheckCircle2, accent: T.good, soft: T.goodSoft },
// ];

// const PRIORITY_STYLE = {
//   High: { color: T.bad, bg: T.badSoft },
//   Medium: { color: T.warn, bg: T.warnSoft },
//   Low: { color: T.primary, bg: T.bg },
// };

// export const getTaskId = (task) => task?._id || task?.id;

// const getInitialLetter = (name) => {
//   const clean = String(name || "").trim();
//   return clean ? clean.charAt(0).toUpperCase() : "U";
// };

// export const getLocalDateStr = (offsetDays = 0) => {
//   const d = new Date();
//   d.setDate(d.getDate() + offsetDays);
//   const year = d.getFullYear();
//   const month = String(d.getMonth() + 1).padStart(2, "0");
//   const day = String(d.getDate()).padStart(2, "0");
//   return `${year}-${month}-${day}`;
// };

// export const loadSavedTasks = () => {
//   try {
//     const raw = localStorage.getItem(TASKS_STORAGE_KEY);
//     if (!raw) return [];
//     const parsed = JSON.parse(raw);
//     return Array.isArray(parsed) ? parsed : [];
//   } catch {
//     return [];
//   }
// };

// export const saveTasksToStorage = (tasks) => {
//   try {
//     localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
//     window.dispatchEvent(new Event("dw_tasks_updated"));
//   } catch {
//     // ignore storage errors
//   }
// };

// export const fetchTasksFromApi = async () => {
//   const data = await apiRequest("/tasks");
//   return Array.isArray(data) ? data : Array.isArray(data?.tasks) ? data.tasks : [];
// };

// export default function TaskManagerPage({ currentUser, searchQuery = "" }) {
//   const [employees, setEmployees] = useState([]);
//   const [loadingEmp, setLoadingEmp] = useState(false);
//   const [loadingTasks, setLoadingTasks] = useState(false);

//   const [tasks, setTasks] = useState(loadSavedTasks);

//   const [title, setTitle] = useState("");
//   const [description, setDescription] = useState("");
//   const [priority, setPriority] = useState("Medium");
//   const [dueDate, setDueDate] = useState("");
//   const [assigneeEmail, setAssigneeEmail] = useState("");
//   const [selectedClientOption, setSelectedClientOption] = useState(DEFAULT_CLIENTS[0]);
//   const [customClientName, setCustomClientName] = useState("");

//   const [dateFilterMode, setDateFilterMode] = useState("all");
//   const [customFilterDate, setCustomFilterDate] = useState(getLocalDateStr(0));
//   const [clientFilter, setClientFilter] = useState("ALL");

//   const [editingTask, setEditingTask] = useState(null);
//   const [editClientMode, setEditClientMode] = useState("select");
//   const [newReasonInput, setNewReasonInput] = useState("");

//   const [draggedTaskId, setDraggedTaskId] = useState(null);
//   const [dragOverCol, setDragOverCol] = useState(null);
//   const [activeMoverPopup, setActiveMoverPopup] = useState(null);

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
//     const syncFromStorage = () => {
//       setTasks(loadSavedTasks());
//     };
//     window.addEventListener("storage", syncFromStorage);
//     window.addEventListener("dw_tasks_updated", syncFromStorage);
//     return () => {
//       window.removeEventListener("storage", syncFromStorage);
//       window.removeEventListener("dw_tasks_updated", syncFromStorage);
//     };
//   }, []);

//   const fetchEmployees = useCallback(async () => {
//     try {
//       setLoadingEmp(true);
//       const data = await apiRequest("/employees");
//       const list = Array.isArray(data) ? data : [];
//       setEmployees(list);
//       if (list.length > 0 && !assigneeEmail) {
//         setAssigneeEmail(list[0].email || list[0]._id || "");
//       }
//     } catch {
//       setEmployees([]);
//     } finally {
//       setLoadingEmp(false);
//     }
//   }, [assigneeEmail]);

//   useEffect(() => {
//     fetchEmployees();
//   }, [fetchEmployees]);

//   const clientOptions = useMemo(() => {
//     const set = new Set(DEFAULT_CLIENTS);
//     tasks.forEach((t) => {
//       if (t.clientName && String(t.clientName).trim()) {
//         set.add(String(t.clientName).trim());
//       }
//     });
//     return Array.from(set);
//   }, [tasks]);

//   const assigneeOptions = useMemo(() => {
//     const map = new Map();

//     if (currentUser?.email) {
//       map.set(currentUser.email.toLowerCase(), {
//         id: currentUser._id || currentUser.email,
//         name: currentUser.name || currentUser.email,
//         email: currentUser.email,
//         role: currentUser.role || "User",
//         department: currentUser.department || "",
//       });
//     }

//     employees.forEach((emp) => {
//       const key = (emp.email || emp._id || "").toLowerCase();
//       if (!key) return;
//       map.set(key, {
//         id: emp._id || emp.email,
//         name: emp.name || emp.email,
//         email: emp.email || "",
//         role: emp.designation || emp.role || "Employee",
//         department: emp.department || "",
//       });
//     });

//     return Array.from(map.values());
//   }, [employees, currentUser]);

//   const handleCreateTask = async (e) => {
//     e.preventDefault();
//     if (!title.trim()) return;

//     const finalClient =
//       selectedClientOption === "__CUSTOM__"
//         ? customClientName.trim() || "General Client"
//         : selectedClientOption;

//     const chosen =
//       assigneeOptions.find(
//         (opt) =>
//           (opt.email && opt.email.toLowerCase() === assigneeEmail.toLowerCase()) ||
//           String(opt.id) === String(assigneeEmail)
//       ) ||
//       assigneeOptions[0] || {
//         name: actorName,
//         email: actorEmail,
//         role: actorRole,
//       };

//     const payload = {
//       clientName: finalClient,
//       title: title.trim(),
//       description: description.trim(),
//       editReasons: [],
//       priority,
//       dueDate: dueDate || "",
//       createdDate: getLocalDateStr(0),
//       status: "assigned",
//       postingStage: "assigned",
//       assignedToName: chosen.name,
//       assignedToEmail: chosen.email,
//       assignedToRole: chosen.role,
//       createdByName: actorName,
//       createdByEmail: actorEmail,
//     };

//     try {
//       const res = await apiRequest("/tasks", "POST", payload);
//       const created = res?.task || { ...payload, id: `TSK-${Date.now().toString().slice(-6)}` };
//       setTasks((prev) => {
//         const next = [created, ...prev];
//         saveTasksToStorage(next);
//         return next;
//       });
//     } catch (err) {
//       alert("Backend me task save nahi ho paya: " + err.message);
//       const fallbackTask = {
//         ...payload,
//         id: `TSK-${Date.now().toString().slice(-6)}`,
//         createdAt: new Date().toISOString(),
//       };
//       setTasks((prev) => {
//         const next = [fallbackTask, ...prev];
//         saveTasksToStorage(next);
//         return next;
//       });
//     }

//     setTitle("");
//     setDescription("");
//     setDueDate("");
//     setPriority("Medium");
//     if (selectedClientOption === "__CUSTOM__") {
//       setSelectedClientOption(finalClient);
//       setCustomClientName("");
//     }
//   };

//   const moveTaskToStage = async (taskId, nextStage) => {
//     const target = tasks.find((t) => getTaskId(t) === taskId);
//     if (!target || target.status === nextStage) return;

//     const shouldRecordMover = nextStage === "ongoing" || nextStage === "done";
//     const nextPostingStage =
//       nextStage === "done"
//         ? target.postingStage === "posting"
//           ? "posting"
//           : "received"
//         : "assigned";

//     const updatedFields = {
//       status: nextStage,
//       postingStage: nextPostingStage,
//       movedByName: shouldRecordMover ? actorName : target.movedByName || "",
//       movedByEmail: shouldRecordMover ? actorEmail : target.movedByEmail || "",
//       movedByRole: shouldRecordMover ? actorRole : target.movedByRole || "",
//       movedAt: shouldRecordMover ? new Date().toLocaleString("en-IN") : target.movedAt || "",
//     };

//     setTasks((prev) => {
//       const next = prev.map((t) => (getTaskId(t) === taskId ? { ...t, ...updatedFields } : t));
//       saveTasksToStorage(next);
//       return next;
//     });
//     setActiveMoverPopup(null);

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

//   const openEditModal = (task) => {
//     const existsInOptions = clientOptions.includes(task.clientName);
//     setEditClientMode(existsInOptions ? "select" : "custom");
//     setNewReasonInput("");
//     setEditingTask({
//       ...task,
//       editReasons: Array.isArray(task.editReasons) ? task.editReasons.slice(0, MAX_EDIT_REASONS) : [],
//       _editId: getTaskId(task),
//     });
//   };

//   const handleAddReasonInModal = () => {
//     if (!editingTask) return;
//     const trimmed = newReasonInput.trim();
//     if (!trimmed) return;
//     const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
//     if (currentReasons.length >= MAX_EDIT_REASONS) return;

//     const nextReasons = [
//       ...currentReasons,
//       {
//         text: trimmed,
//         addedBy: actorName,
//         addedAt: new Date().toLocaleString("en-IN"),
//       },
//     ];
//     setEditingTask({ ...editingTask, editReasons: nextReasons });
//     setNewReasonInput("");
//   };

//   const handleRemoveReasonInModal = (idx) => {
//     if (!editingTask) return;
//     const currentReasons = Array.isArray(editingTask.editReasons) ? editingTask.editReasons : [];
//     setEditingTask({
//       ...editingTask,
//       editReasons: currentReasons.filter((_, i) => i !== idx),
//     });
//   };

//   const handleSaveEditedTask = async (e) => {
//     e.preventDefault();
//     if (!editingTask || !editingTask.title.trim()) return;

//     const editId = editingTask._editId || getTaskId(editingTask);
//     const chosenEmp = assigneeOptions.find(
//       (opt) =>
//         (opt.email && opt.email.toLowerCase() === (editingTask.assignedToEmail || "").toLowerCase()) ||
//         opt.name === editingTask.assignedToName
//     );

//     const nextPostingStage =
//       editingTask.status === "done"
//         ? editingTask.postingStage === "posting"
//           ? "posting"
//           : "received"
//         : "assigned";

//     let finalReasons = Array.isArray(editingTask.editReasons)
//       ? editingTask.editReasons.slice(0, MAX_EDIT_REASONS)
//       : [];

//     if (newReasonInput.trim() && finalReasons.length < MAX_EDIT_REASONS) {
//       finalReasons = [
//         ...finalReasons,
//         {
//           text: newReasonInput.trim(),
//           addedBy: actorName,
//           addedAt: new Date().toLocaleString("en-IN"),
//         },
//       ];
//     }

//     const updatedPayload = {
//       clientName: (editingTask.clientName || "").trim() || "General Client",
//       title: editingTask.title.trim(),
//       description: (editingTask.description || "").trim(),
//       editReasons: finalReasons,
//       priority: editingTask.priority || "Medium",
//       dueDate: editingTask.dueDate || "",
//       status: editingTask.status,
//       postingStage: nextPostingStage,
//       assignedToName: chosenEmp ? chosenEmp.name : editingTask.assignedToName,
//       assignedToEmail: chosenEmp ? chosenEmp.email : editingTask.assignedToEmail,
//       assignedToRole: chosenEmp ? chosenEmp.role : editingTask.assignedToRole,
//     };

//     setTasks((prev) => {
//       const next = prev.map((t) => (getTaskId(t) === editId ? { ...t, ...updatedPayload } : t));
//       saveTasksToStorage(next);
//       return next;
//     });
//     setEditingTask(null);
//     setNewReasonInput("");

//     if (editingTask._id) {
//       try {
//         const res = await apiRequest(`/tasks/${editingTask._id}`, "PUT", updatedPayload);
//         if (res?.task) {
//           setTasks((prev) => {
//             const next = prev.map((t) => (getTaskId(t) === editId ? res.task : t));
//             saveTasksToStorage(next);
//             return next;
//           });
//         }
//       } catch {
//         // local state already updated
//       }
//     }
//   };

//   const handleDeleteTask = async (task) => {
//     const taskId = getTaskId(task);
//     if (!window.confirm(`Kya aap "${task.title}" task ko delete karna chahte hain?`)) return;

//     setTasks((prev) => {
//       const next = prev.filter((t) => getTaskId(t) !== taskId);
//       saveTasksToStorage(next);
//       return next;
//     });
//     if (activeMoverPopup && getTaskId(activeMoverPopup) === taskId) {
//       setActiveMoverPopup(null);
//     }

//     if (task._id) {
//       try {
//         await apiRequest(`/tasks/${task._id}`, "DELETE");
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

//   const handleDragOver = (e, colKey) => {
//     e.preventDefault();
//     e.dataTransfer.dropEffect = "move";
//     if (dragOverCol !== colKey) {
//       setDragOverCol(colKey);
//     }
//   };

//   const handleDrop = (e, colKey) => {
//     e.preventDefault();
//     const idFromTransfer = e.dataTransfer.getData("text/plain");
//     const targetId = idFromTransfer || draggedTaskId;
//     if (targetId) {
//       moveTaskToStage(targetId, colKey);
//     }
//     setDraggedTaskId(null);
//     setDragOverCol(null);
//   };

//   const todayStr = getLocalDateStr(0);
//   const yesterdayStr = getLocalDateStr(-1);

//   const filteredTasks = tasks.filter((t) => {
//     const taskDate = t.createdDate || (t.createdAt ? t.createdAt.slice(0, 10) : "");
//     if (dateFilterMode === "today" && taskDate !== todayStr) return false;
//     if (dateFilterMode === "yesterday" && taskDate !== yesterdayStr) return false;
//     if (dateFilterMode === "custom" && customFilterDate && taskDate !== customFilterDate) {
//       return false;
//     }

//     if (clientFilter !== "ALL" && (t.clientName || "General Client") !== clientFilter) {
//       return false;
//     }

//     const q = searchQuery.trim().toLowerCase();
//     if (!q) return true;
//     return (
//       (t.title || "").toLowerCase().includes(q) ||
//       (t.clientName || "").toLowerCase().includes(q) ||
//       (t.description || "").toLowerCase().includes(q) ||
//       (t.assignedToName || "").toLowerCase().includes(q) ||
//       (t.movedByName || "").toLowerCase().includes(q)
//     );
//   });

//   const modalReasons = Array.isArray(editingTask?.editReasons) ? editingTask.editReasons : [];
//   const canAddMoreReasons = modalReasons.length < MAX_EDIT_REASONS;

//   return (
//     <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
//       <div
//         style={{
//           display: "flex",
//           justifyContent: "space-between",
//           alignItems: "center",
//           marginBottom: 20,
//           flexWrap: "wrap",
//           gap: 10,
//         }}
//       >
//         <PageHeader
//           title="Task Board & Assignment"
//           subtitle="Tasks create, assign, edit, delete aur date-wise track karein"
//         />
//         <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
//           <button
//             type="button"
//             onClick={loadTasks}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.text,
//               border: `1px solid ${T.border}`,
//               display: "flex",
//               alignItems: "center",
//               gap: 6,
//             }}
//           >
//             <RefreshCw size={14} /> {loadingTasks ? "Syncing..." : "Sync Tasks"}
//           </button>
//           <button
//             type="button"
//             onClick={fetchEmployees}
//             style={{
//               ...primaryBtn,
//               background: T.surface,
//               color: T.text,
//               border: `1px solid ${T.border}`,
//               display: "flex",
//               alignItems: "center",
//               gap: 6,
//             }}
//           >
//             <RefreshCw size={14} /> {loadingEmp ? "Loading..." : "Refresh Employees"}
//           </button>
//         </div>
//       </div>

//       <section style={cardStyle({ padding: 20, marginBottom: 22, border: `1px solid ${T.border}` })}>
//         <div
//           style={{
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "space-between",
//             marginBottom: 14,
//             flexWrap: "wrap",
//             gap: 8,
//           }}
//         >
//           <div>
//             <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
//               1. Create & Assign New Task
//             </h2>
//             <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
//               Admin ya employee kisi bhi client ke liye task assign kar sakte hain
//             </p>
//           </div>
//           <span
//             style={{
//               fontFamily: monoFont,
//               fontSize: 11,
//               color: T.primary,
//               background: T.bg,
//               border: `1px solid ${T.border}`,
//               padding: "4px 10px",
//               borderRadius: 999,
//             }}
//           >
//             By: {actorName}
//           </span>
//         </div>

//         <form onSubmit={handleCreateTask} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name *</label>
//             <select
//               value={selectedClientOption}
//               onChange={(e) => setSelectedClientOption(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               {clientOptions.map((c) => (
//                 <option key={c} value={c}>
//                   {c}
//                 </option>
//               ))}
//               <option value="__CUSTOM__">+ Custom Client Name...</option>
//             </select>
//             {selectedClientOption === "__CUSTOM__" && (
//               <input
//                 type="text"
//                 required
//                 placeholder="Enter new client name..."
//                 value={customClientName}
//                 onChange={(e) => setCustomClientName(e.target.value)}
//                 style={{
//                   marginTop: 4,
//                   padding: "8px 11px",
//                   borderRadius: 8,
//                   border: `1px solid ${T.primary}`,
//                   background: T.surface,
//                   color: T.text,
//                   fontFamily: bodyFont,
//                   fontSize: 12.5,
//                   outline: "none",
//                 }}
//               />
//             )}
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
//             <input
//               type="text"
//               required
//               placeholder="e.g. Reel edit & carousel design"
//               value={title}
//               onChange={(e) => setTitle(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assign To (Employee)</label>
//             <select
//               value={assigneeEmail}
//               onChange={(e) => setAssigneeEmail(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               {assigneeOptions.length === 0 ? (
//                 <option value={actorName}>{actorName}</option>
//               ) : (
//                 assigneeOptions.map((emp) => (
//                   <option key={emp.email || emp.id} value={emp.email || emp.id}>
//                     {emp.name} {emp.department ? `(${emp.department})` : ""}
//                   </option>
//                 ))
//               )}
//             </select>
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
//             <select
//               value={priority}
//               onChange={(e) => setPriority(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             >
//               <option value="High">High</option>
//               <option value="Medium">Medium</option>
//               <option value="Low">Low</option>
//             </select>
//           </div>

//           <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date</label>
//             <input
//               type="date"
//               value={dueDate}
//               onChange={(e) => setDueDate(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div>

//           {/* <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 5 }}>
//             <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Details / Notes</label>
//             <input
//               type="text"
//               placeholder="Short instructions or deliverable details..."
//               value={description}
//               onChange={(e) => setDescription(e.target.value)}
//               style={{
//                 padding: "9px 12px",
//                 borderRadius: 9,
//                 border: `1px solid ${T.border}`,
//                 background: T.surface,
//                 color: T.text,
//                 fontFamily: bodyFont,
//                 fontSize: 13,
//                 outline: "none",
//               }}
//             />
//           </div> */}

//           <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 5 }}>
//   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Details / Notes</label>
//   <textarea
//     rows={3}
//     placeholder="Short instructions or deliverable details..."
//     value={description}
//     onChange={(e) => setDescription(e.target.value)}
//     style={{
//       padding: "9px 12px",
//       borderRadius: 9,
//       border: `1px solid ${T.border}`,
//       background: T.surface,
//       color: T.text,
//       fontFamily: bodyFont,
//       fontSize: 13,
//       outline: "none",
//       resize: "vertical",
//       minHeight: 76,
//       lineHeight: 1.45,
//     }}
//   />
// </div>

//           <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
//             <button
//               type="submit"
//               style={{
//                 ...primaryBtn,
//                 display: "inline-flex",
//                 alignItems: "center",
//                 gap: 6,
//                 padding: "10px 18px",
//               }}
//             >
//               <Plus size={15} /> Create & Assign Task
//             </button>
//           </div>
//         </form>
//       </section>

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
//         <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
//           <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, color: T.textSoft, marginRight: 4 }}>
//             <Calendar size={14} color={T.primary} /> Assigned Date:
//           </span>
//           {[
//             { id: "all", label: "All Dates" },
//             { id: "today", label: "Today" },
//             { id: "yesterday", label: "Yesterday (Kal)" },
//             { id: "custom", label: "Pick Date" },
//           ].map((btn) => (
//             <button
//               key={btn.id}
//               type="button"
//               onClick={() => setDateFilterMode(btn.id)}
//               style={{
//                 padding: "5px 11px",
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
//                 padding: "4px 9px",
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
//             <option value="ALL">All Clients ({tasks.length})</option>
//             {clientOptions.map((c) => (
//               <option key={c} value={c}>
//                 {c}
//               </option>
//             ))}
//           </select>
//         </div>
//       </div>

//       <section>
//         <div style={{ marginBottom: 12 }}>
//           <h2 style={{ fontFamily: displayFont, fontSize: 16, fontWeight: 700, margin: 0, color: T.text }}>
//             2. Task Status Board (Assigned • Ongoing • Done)
//           </h2>
//           <p style={{ margin: "2px 0 0", fontSize: 12, color: T.textSoft }}>
//             Drag & drop se status badlein, pencil icon se edit karein, aur done hone par Social Media Posting page me automatically sync hoga.
//           </p>
//         </div>

//         <div
//           style={{
//             display: "grid",
//             gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
//             gap: 16,
//             alignItems: "start",
//           }}
//         >
//           {COLUMNS.map((col) => {
//             const ColIcon = col.Icon;
//             const colTasks = filteredTasks.filter((t) => t.status === col.key);
//             const isOver = dragOverCol === col.key;

//             return (
//               <div
//                 key={col.key}
//                 onDragOver={(e) => handleDragOver(e, col.key)}
//                 onDragLeave={() => setDragOverCol(null)}
//                 onDrop={(e) => handleDrop(e, col.key)}
//                 style={cardStyle({
//                   padding: 14,
//                   minHeight: 360,
//                   background: isOver ? T.bg : T.surface,
//                   border: `1.5px dashed ${isOver ? col.accent : T.border}`,
//                   display: "flex",
//                   flexDirection: "column",
//                   gap: 12,
//                 })}
//               >
//                 <div
//                   style={{
//                     display: "flex",
//                     alignItems: "center",
//                     justifyContent: "space-between",
//                     paddingBottom: 10,
//                     borderBottom: `1px solid ${T.border}`,
//                   }}
//                 >
//                   <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//                     <div
//                       style={{
//                         width: 28,
//                         height: 28,
//                         borderRadius: 8,
//                         background: col.soft,
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                       }}
//                     >
//                       <ColIcon size={15} color={col.accent} />
//                     </div>
//                     <span style={{ fontFamily: displayFont, fontWeight: 700, fontSize: 14.5, color: T.text }}>
//                       {col.title}
//                     </span>
//                   </div>

//                   <span
//                     style={{
//                       fontFamily: monoFont,
//                       fontSize: 11,
//                       fontWeight: 700,
//                       color: col.accent,
//                       background: col.soft,
//                       padding: "2px 9px",
//                       borderRadius: 999,
//                     }}
//                   >
//                     {colTasks.length}
//                   </span>
//                 </div>

//                 {colTasks.length === 0 ? (
//                   <div
//                     style={{
//                       flex: 1,
//                       display: "flex",
//                       alignItems: "center",
//                       justifyContent: "center",
//                       color: T.textFaint,
//                       fontSize: 12.5,
//                       padding: "32px 12px",
//                       textAlign: "center",
//                     }}
//                   >
//                     {col.key === "assigned"
//                       ? "Is filter me koi assigned task nahi hai."
//                       : `${col.title} me task drop karein.`}
//                   </div>
//                 ) : (
//                   <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
//                     {colTasks.map((task) => {
//                       const taskId = getTaskId(task);
//                       const pStyle = PRIORITY_STYLE[task.priority] || PRIORITY_STYLE.Medium;
//                       const showMoverBadge =
//                         (task.status === "ongoing" || task.status === "done") && task.movedByName;
//                       const createdDisplay =
//                         task.createdDate || (task.createdAt ? task.createdAt.slice(0, 10) : "");
//                       const reasons = Array.isArray(task.editReasons) ? task.editReasons : [];

//                       return (
//                         <div
//                           key={taskId}
//                           draggable
//                           onDragStart={(e) => handleDragStart(e, taskId)}
//                           onDragEnd={() => {
//                             setDraggedTaskId(null);
//                             setDragOverCol(null);
//                           }}
//                           style={{
//                             background: T.bg,
//                             border: `1px solid ${T.border}`,
//                             borderRadius: 12,
//                             padding: 12,
//                             cursor: "grab",
//                             display: "flex",
//                             flexDirection: "column",
//                             gap: 8,
//                             position: "relative",
//                           }}
//                         >
//                           <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
//                             <span
//                               style={{
//                                 display: "inline-flex",
//                                 alignItems: "center",
//                                 gap: 4,
//                                 fontSize: 10.5,
//                                 fontWeight: 700,
//                                 color: T.primary,
//                                 background: T.surface,
//                                 border: `1px solid ${T.border}`,
//                                 padding: "2px 8px",
//                                 borderRadius: 999,
//                               }}
//                             >
//                               <Building2 size={11} /> {task.clientName || "General Client"}
//                             </span>

//                             <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
//                               <span
//                                 style={{
//                                   fontFamily: monoFont,
//                                   fontSize: 10,
//                                   fontWeight: 700,
//                                   color: pStyle.color,
//                                   background: pStyle.bg,
//                                   padding: "2px 7px",
//                                   borderRadius: 999,
//                                 }}
//                               >
//                                 {task.priority}
//                               </span>

//                               <button
//                                 type="button"
//                                 title="Edit Task"
//                                 onClick={() => openEditModal(task)}
//                                 style={{
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.textSoft,
//                                   borderRadius: 6,
//                                   width: 24,
//                                   height: 24,
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   cursor: "pointer",
//                                 }}
//                               >
//                                 <Pencil size={12} />
//                               </button>

//                               <button
//                                 type="button"
//                                 title="Delete Task"
//                                 onClick={() => handleDeleteTask(task)}
//                                 style={{
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.bad,
//                                   borderRadius: 6,
//                                   width: 24,
//                                   height: 24,
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   cursor: "pointer",
//                                 }}
//                               >
//                                 <Trash2 size={12} />
//                               </button>
//                             </div>
//                           </div>

//                           <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                             <GripVertical size={14} color={T.textFaint} style={{ flexShrink: 0 }} />
//                             <span
//                               style={{
//                                 fontFamily: displayFont,
//                                 fontWeight: 700,
//                                 fontSize: 13.5,
//                                 color: T.text,
//                                 wordBreak: "break-word",
//                               }}
//                             >
//                               {task.title}
//                             </span>
//                           </div>

//                           {task.description && (
//                             <p style={{ margin: 0, fontSize: 12, color: T.textSoft, lineHeight: 1.45, whiteSpace: "pre-wrap",
//       wordBreak: "break-word", }}>
//                               {task.description}
//                             </p>
//                           )}

//                           {reasons.length > 0 && (
//                             <div
//                               style={{
//                                 background: T.surface,
//                                 border: `1px solid ${T.border}`,
//                                 borderRadius: 8,
//                                 padding: "6px 8px",
//                                 display: "flex",
//                                 flexDirection: "column",
//                                 gap: 3,
//                               }}
//                             >
//                               {reasons.map((r, i) => (
//                                 <div key={i} style={{ fontSize: 11, color: T.textSoft, lineHeight: 1.35 }}>
//                                   <b style={{ color: T.primary }}>Reason {i + 1}:</b> {r.text}
//                                 </div>
//                               ))}
//                             </div>
//                           )}

//                           <div
//                             style={{
//                               display: "flex",
//                               alignItems: "center",
//                               justifyContent: "space-between",
//                               gap: 8,
//                               fontSize: 11.5,
//                               color: T.textSoft,
//                               borderTop: `1px solid ${T.border}`,
//                               paddingTop: 8,
//                               flexWrap: "wrap",
//                             }}
//                           >
//                             <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
//                               <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
//                                 <UserCheck size={13} color={T.primary} />
//                                 <span>
//                                   <b>{task.assignedToName}</b>
//                                 </span>
//                               </div>
//                               {createdDisplay && (
//                                 <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint }}>
//                                   Assigned: {createdDisplay}
//                                 </span>
//                               )}
//                             </div>

//                             <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
//                               {task.dueDate && (
//                                 <span style={{ fontFamily: monoFont, fontSize: 10.5, color: T.textFaint }}>
//                                   Due: {task.dueDate}
//                                 </span>
//                               )}

//                               {showMoverBadge && (
//                                 <button
//                                   type="button"
//                                   title="Tap to see who moved this task"
//                                   onClick={(e) => {
//                                     e.stopPropagation();
//                                     setActiveMoverPopup((prev) =>
//                                       prev && getTaskId(prev) === taskId ? null : task
//                                     );
//                                   }}
//                                   style={{
//                                     width: 24,
//                                     height: 24,
//                                     borderRadius: "50%",
//                                     border: "none",
//                                     background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
//                                     color: "#fff",
//                                     fontFamily: displayFont,
//                                     fontWeight: 700,
//                                     fontSize: 11.5,
//                                     cursor: "pointer",
//                                     display: "inline-flex",
//                                     alignItems: "center",
//                                     justifyContent: "center",
//                                     flexShrink: 0,
//                                   }}
//                                 >
//                                   {getInitialLetter(task.movedByName)}
//                                 </button>
//                               )}
//                             </div>
//                           </div>

//                           {activeMoverPopup && getTaskId(activeMoverPopup) === taskId && showMoverBadge && (
//                             <div
//                               style={{
//                                 background: T.surface,
//                                 border: `1px solid ${T.primary}`,
//                                 borderRadius: 9,
//                                 padding: "8px 10px",
//                                 fontSize: 11.5,
//                                 color: T.text,
//                                 boxShadow: T.shadowSm,
//                                 display: "flex",
//                                 justifyContent: "space-between",
//                                 alignItems: "flex-start",
//                                 gap: 8,
//                               }}
//                             >
//                               <div>
//                                 <div>
//                                   Moved to <b>{task.status.toUpperCase()}</b> by{" "}
//                                   <b style={{ color: T.primary }}>{task.movedByName}</b>
//                                 </div>
//                                 {task.movedAt && (
//                                   <div style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginTop: 2 }}>
//                                     {task.movedAt}
//                                   </div>
//                                 )}
//                               </div>
//                               <button
//                                 type="button"
//                                 onClick={() => setActiveMoverPopup(null)}
//                                 style={{
//                                   background: "transparent",
//                                   border: "none",
//                                   cursor: "pointer",
//                                   color: T.textFaint,
//                                   padding: 0,
//                                 }}
//                               >
//                                 <X size={13} />
//                               </button>
//                             </div>
//                           )}

//                           <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginTop: 2 }}>
//                             {col.key !== "assigned" ? (
//                               <button
//                                 type="button"
//                                 onClick={() =>
//                                   moveTaskToStage(taskId, col.key === "done" ? "ongoing" : "assigned")
//                                 }
//                                 style={{
//                                   flex: 1,
//                                   padding: "5px 8px",
//                                   borderRadius: 7,
//                                   border: `1px solid ${T.border}`,
//                                   background: T.surface,
//                                   color: T.textSoft,
//                                   fontSize: 11,
//                                   fontWeight: 600,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   gap: 4,
//                                 }}
//                               >
//                                 <ArrowLeft size={12} /> {col.key === "done" ? "Ongoing" : "Assigned"}
//                               </button>
//                             ) : (
//                               <div />
//                             )}

//                             {col.key !== "done" && (
//                               <button
//                                 type="button"
//                                 onClick={() =>
//                                   moveTaskToStage(taskId, col.key === "assigned" ? "ongoing" : "done")
//                                 }
//                                 style={{
//                                   flex: 1,
//                                   padding: "5px 8px",
//                                   borderRadius: 7,
//                                   border: "none",
//                                   background: col.accent,
//                                   color: "#fff",
//                                   fontSize: 11,
//                                   fontWeight: 600,
//                                   cursor: "pointer",
//                                   display: "inline-flex",
//                                   alignItems: "center",
//                                   justifyContent: "center",
//                                   gap: 4,
//                                 }}
//                               >
//                                 {col.key === "assigned" ? "Ongoing" : "Done"} <ArrowRight size={12} />
//                               </button>
//                             )}
//                           </div>
//                         </div>
//                       );
//                     })}
//                   </div>
//                 )}
//               </div>
//             );
//           })}
//         </div>
//       </section>

//       {/* EDIT TASK MODAL */}
//       {editingTask && (
//         <div
//           onClick={() => {
//             setEditingTask(null);
//             setNewReasonInput("");
//           }}
//           style={{
//             position: "fixed",
//             inset: 0,
//             background: "rgba(0,0,0,0.55)",
//             backdropFilter: "blur(4px)",
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "center",
//             zIndex: 1000,
//             padding: 16,
//           }}
//         >
//           <div
//             onClick={(e) => e.stopPropagation()}
//             style={cardStyle({
//               width: "100%",
//               maxWidth: 540,
//               maxHeight: "90vh",
//               overflowY: "auto",
//               padding: 22,
//               background: T.surface,
//               border: `1px solid ${T.border}`,
//             })}
//           >
//             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
//               <h3 style={{ fontFamily: displayFont, fontSize: 17, fontWeight: 700, margin: 0, color: T.text }}>
//                 Edit Task ({editingTask.id || editingTask._id?.slice(-6)})
//               </h3>
//               <button
//                 type="button"
//                 onClick={() => {
//                   setEditingTask(null);
//                   setNewReasonInput("");
//                 }}
//                 style={{
//                   border: "none",
//                   background: T.bg,
//                   borderRadius: "50%",
//                   width: 30,
//                   height: 30,
//                   cursor: "pointer",
//                   display: "flex",
//                   alignItems: "center",
//                   justifyContent: "center",
//                   color: T.textSoft,
//                 }}
//               >
//                 <X size={16} />
//               </button>
//             </div>

//             <form onSubmit={handleSaveEditedTask} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Client Name</label>
//                 {editClientMode === "select" ? (
//                   <select
//                     value={editingTask.clientName}
//                     onChange={(e) => {
//                       if (e.target.value === "__CUSTOM__") {
//                         setEditClientMode("custom");
//                         setEditingTask({ ...editingTask, clientName: "" });
//                       } else {
//                         setEditingTask({ ...editingTask, clientName: e.target.value });
//                       }
//                     }}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     {clientOptions.map((c) => (
//                       <option key={c} value={c}>
//                         {c}
//                       </option>
//                     ))}
//                     <option value="__CUSTOM__">+ Custom Client Name...</option>
//                   </select>
//                 ) : (
//                   <div style={{ display: "flex", gap: 6 }}>
//                     <input
//                       type="text"
//                       required
//                       value={editingTask.clientName}
//                       onChange={(e) => setEditingTask({ ...editingTask, clientName: e.target.value })}
//                       style={{
//                         flex: 1,
//                         padding: "9px 12px",
//                         borderRadius: 9,
//                         border: `1px solid ${T.primary}`,
//                         background: T.bg,
//                         color: T.text,
//                         fontSize: 13,
//                       }}
//                     />
//                     <button
//                       type="button"
//                       onClick={() => setEditClientMode("select")}
//                       style={{
//                         padding: "0 10px",
//                         borderRadius: 8,
//                         border: `1px solid ${T.border}`,
//                         background: T.surface,
//                         fontSize: 11.5,
//                         cursor: "pointer",
//                       }}
//                     >
//                       List
//                     </button>
//                   </div>
//                 )}
//               </div>

//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Task Title *</label>
//                 <input
//                   type="text"
//                   required
//                   value={editingTask.title}
//                   onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
//                   style={{
//                     padding: "9px 12px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.text,
//                     fontSize: 13,
//                   }}
//                 />
//               </div>

//               <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Assigned Employee</label>
//                   <select
//                     value={editingTask.assignedToEmail || editingTask.assignedToName}
//                     onChange={(e) => {
//                       const val = e.target.value;
//                       const match = assigneeOptions.find(
//                         (o) => o.email === val || o.name === val
//                       );
//                       setEditingTask({
//                         ...editingTask,
//                         assignedToEmail: match ? match.email : val,
//                         assignedToName: match ? match.name : val,
//                       });
//                     }}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     {assigneeOptions.map((emp) => (
//                       <option key={emp.email || emp.id} value={emp.email || emp.name}>
//                         {emp.name}
//                       </option>
//                     ))}
//                   </select>
//                 </div>

//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Status</label>
//                   <select
//                     value={editingTask.status}
//                     onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     <option value="assigned">Assigned</option>
//                     <option value="ongoing">Ongoing</option>
//                     <option value="done">Done</option>
//                   </select>
//                 </div>
//               </div>

//               <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Priority</label>
//                   <select
//                     value={editingTask.priority}
//                     onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   >
//                     <option value="High">High</option>
//                     <option value="Medium">Medium</option>
//                     <option value="Low">Low</option>
//                   </select>
//                 </div>

//                 <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Due Date</label>
//                   <input
//                     type="date"
//                     value={editingTask.dueDate || ""}
//                     onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
//                     style={{
//                       padding: "9px 12px",
//                       borderRadius: 9,
//                       border: `1px solid ${T.border}`,
//                       background: T.bg,
//                       color: T.text,
//                       fontSize: 13,
//                     }}
//                   />
//                 </div>
//               </div>

//               {/* <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//                 <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Description / Notes</label>
//                 <input
//                   type="text"
//                   value={editingTask.description || ""}
//                   onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
//                   style={{
//                     padding: "9px 12px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.text,
//                     fontSize: 13,
//                   }}
//                 />
//               </div> */}

//               <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
//   <label style={{ fontSize: 12, fontWeight: 600, color: T.textSoft }}>Description / Notes</label>
//   <textarea
//     rows={3}
//     value={editingTask.description || ""}
//     onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
//     style={{
//       padding: "9px 12px",
//       borderRadius: 9,
//       border: `1px solid ${T.border}`,
//       background: T.bg,
//       color: T.text,
//       fontFamily: bodyFont,
//       fontSize: 13,
//       outline: "none",
//       resize: "vertical",
//       minHeight: 76,
//       lineHeight: 1.45,
//     }}
//   />
// </div>

//               {/* Edit Reasons Section (Max 5) */}
//               <div
//                 style={{
//                   background: T.bg,
//                   border: `1px solid ${T.border}`,
//                   borderRadius: 10,
//                   padding: 12,
//                   display: "flex",
//                   flexDirection: "column",
//                   gap: 8,
//                 }}
//               >
//                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
//                   <label style={{ fontSize: 12, fontWeight: 700, color: T.text }}>
//                     Edit Reasons / New Descriptions
//                   </label>
//                   <span style={{ fontFamily: monoFont, fontSize: 11, fontWeight: 700, color: T.primary }}>
//                     {modalReasons.length}/{MAX_EDIT_REASONS} Reasons
//                   </span>
//                 </div>

//                 <div style={{ display: "flex", gap: 6 }}>
//                   <input
//                     type="text"
//                     disabled={!canAddMoreReasons}
//                     placeholder={
//                       canAddMoreReasons
//                         ? `Add Reason ${modalReasons.length + 1} (e.g. Client requested revision)...`
//                         : "Max 5 reasons reached"
//                     }
//                     value={newReasonInput}
//                     onChange={(e) => setNewReasonInput(e.target.value)}
//                     style={{
//                       flex: 1,
//                       padding: "8px 10px",
//                       borderRadius: 8,
//                       border: `1px solid ${T.border}`,
//                       background: canAddMoreReasons ? T.surface : T.bg,
//                       color: T.text,
//                       fontSize: 12.5,
//                     }}
//                   />
//                   <button
//                     type="button"
//                     disabled={!canAddMoreReasons || !newReasonInput.trim()}
//                     onClick={handleAddReasonInModal}
//                     style={{
//                       ...primaryBtn,
//                       padding: "8px 12px",
//                       fontSize: 12,
//                       opacity: !canAddMoreReasons || !newReasonInput.trim() ? 0.5 : 1,
//                     }}
//                   >
//                     + Add
//                   </button>
//                 </div>

//                 {modalReasons.length > 0 && (
//                   <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
//                     {modalReasons.map((r, idx) => (
//                       <div
//                         key={idx}
//                         style={{
//                           background: T.surface,
//                           border: `1px solid ${T.border}`,
//                           borderRadius: 8,
//                           padding: "7px 10px",
//                           display: "flex",
//                           justifyContent: "space-between",
//                           alignItems: "center",
//                           gap: 8,
//                           fontSize: 12,
//                         }}
//                       >
//                         <div>
//                           <b style={{ color: T.primary }}>Reason {idx + 1}:</b> {r.text}
//                           {r.addedBy && (
//                             <span style={{ fontFamily: monoFont, fontSize: 10, color: T.textFaint, marginLeft: 6 }}>
//                               ({r.addedBy})
//                             </span>
//                           )}
//                         </div>
//                         <button
//                           type="button"
//                           onClick={() => handleRemoveReasonInModal(idx)}
//                           style={{
//                             border: "none",
//                             background: "transparent",
//                             color: T.bad,
//                             cursor: "pointer",
//                             padding: 2,
//                           }}
//                         >
//                           <X size={13} />
//                         </button>
//                       </div>
//                     ))}
//                   </div>
//                 )}
//               </div>

//               <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
//                 <button
//                   type="button"
//                   onClick={() => {
//                     setEditingTask(null);
//                     setNewReasonInput("");
//                   }}
//                   style={{
//                     padding: "9px 14px",
//                     borderRadius: 9,
//                     border: `1px solid ${T.border}`,
//                     background: T.bg,
//                     color: T.textSoft,
//                     fontWeight: 600,
//                     fontSize: 13,
//                     cursor: "pointer",
//                   }}
//                 >
//                   Cancel
//                 </button>
//                 <button type="submit" style={{ ...primaryBtn, padding: "9px 18px" }}>
//                   Save Changes
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }


