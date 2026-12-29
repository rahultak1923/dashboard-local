import React, { useState, useEffect } from "react";
import {
  LayoutGrid,
  LogOut,
  Network,
  User,
  X,
  FileSpreadsheet,
  Database,
  Star,
  FileText,
  CalendarCheck,
  CalendarOff,
  Briefcase,
  MessageSquare,
  Activity,
  ShieldCheck,
  ListTodo,
 Share2,
  Search,
  Calendar,
} from "lucide-react";
import {
  PORTAL_NAV_ITEMS,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  PERM_SCRIPT_URL,
  APPROVAL_STORAGE_KEY,
} from "../config/portalNavConfig";

const ICON_BY_PAGE = {
  Overview: LayoutGrid,
  Tasks: ListTodo,
  Employees: FileSpreadsheet,
  EmployeeDetails: Database,
  Hiring: Briefcase,
  ChatbotLogs: MessageSquare,
  SeoAudits: Activity,
  Approvals: ShieldCheck,
  Attendance: CalendarCheck,
  Leaves: CalendarOff,
  LeaveApprovals: CalendarCheck,
  Blogs: FileText,
  Ratings: Star,
  Profile: User,
  SocialMediaPosting: Share2,
  SeoTasks: Search,
  TaskCalendar: Calendar,
};

export function resolveUserPermissions(currentUser) {
  if (!currentUser) return { ...DEFAULT_EMPLOYEE_PERMISSIONS };

  if (String(currentUser.role || "").toLowerCase() === "admin") {
    return Object.keys(DEFAULT_EMPLOYEE_PERMISSIONS).reduce((acc, k) => {
      acc[k] = true;
      return acc;
    }, {});
  }

  const emailKey = String(currentUser.email || "").trim().toLowerCase();
  let cached = {};
  try {
    const map = JSON.parse(localStorage.getItem(APPROVAL_STORAGE_KEY) || "{}");
    if (emailKey && map[emailKey]) {
      cached = map[emailKey];
    }
  } catch {
    cached = {};
  }

  return {
    ...DEFAULT_EMPLOYEE_PERMISSIONS,
    ...(currentUser.permissions || {}),
    ...cached,
  };
}

export default function Sidebar({
  currentPage,
  setPage,
  onLogout,
  currentUser,
  sidebarOpen,
  setSidebarOpen,
  userPermissions,
}) {
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const [livePerms, setLivePerms] = useState(() =>
    userPermissions || resolveUserPermissions(currentUser)
  );

  useEffect(() => {
    setLivePerms(userPermissions || resolveUserPermissions(currentUser));
  }, [currentUser, userPermissions]);

  useEffect(() => {
    const email = String(currentUser?.email || "").trim().toLowerCase();
    if (!email || isAdmin) return;

    let active = true;
    fetch(
      `${PERM_SCRIPT_URL}?action=getPermissions&email=${encodeURIComponent(email)}&t=${Date.now()}`,
      {
        method: "GET",
        redirect: "follow",
      }
    )
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.permissions) return;
        const merged = { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...data.permissions };
        setLivePerms(merged);
        try {
          const map = JSON.parse(localStorage.getItem(APPROVAL_STORAGE_KEY) || "{}");
          map[email] = merged;
          localStorage.setItem(APPROVAL_STORAGE_KEY, JSON.stringify(map));
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [currentUser?.email, isAdmin]);

  const perms = isAdmin
    ? Object.keys(DEFAULT_EMPLOYEE_PERMISSIONS).reduce((acc, k) => {
        acc[k] = true;
        return acc;
      }, {})
    : { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...(livePerms || {}) };

  const visibleNavItems = PORTAL_NAV_ITEMS.filter((item) => {
    if (item.employeeOnly && isAdmin) return false;
    if (item.adminOnly) return isAdmin;
    if (!item.permissionKey) return true;
    return isAdmin || Boolean(perms[item.permissionKey]);
  });

  return (
    <aside
      className={`sidebar ${sidebarOpen ? "open" : ""}`}
      style={{
        width: 240,
        background: "linear-gradient(165deg, #132E8C 0%, #0A1958 60%, #060F38 100%)",
        padding: "24px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 24,
        height: "100vh",
        overflowY: "auto",
        zIndex: 50,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 8px",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: "linear-gradient(135deg, #00C2FF, #06E0D6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Network size={18} color="#071238" strokeWidth={2.6} />
          </div>
          <div>
            <div style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: 15, color: "#fff" }}>
              DW CRM
            </div>
            <div style={{ fontFamily: "monospace", fontSize: 9.5, color: "#00C2FF" }}>
              {isAdmin ? "ADMIN PORTAL" : "EMPLOYEE PORTAL"}
            </div>
          </div>
        </div>

        {setSidebarOpen && (
          <button
            onClick={() => setSidebarOpen(false)}
            className="hamburger-btn"
            style={{
              background: "rgba(255,255,255,0.08)",
              border: "none",
              borderRadius: 8,
              width: 30,
              height: 30,
              color: "#fff",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      <nav style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
        {visibleNavItems.map((item) => {
          const Icon = ICON_BY_PAGE[item.key] || LayoutGrid;
          const displayLabel =
            (isAdmin || (item.key === "Leaves" && perms.canApproveLeaves)) && item.adminLabel
              ? item.adminLabel
              : item.label;
          const active =
            currentPage === item.key ||
            (currentPage === "AddEmployee" && item.key === "Employees") ||
            (currentPage === "BlogEditor" && item.key === "Blogs");

          return (
            <div
              key={item.key}
              onClick={() => {
                setPage(item.key);
                if (setSidebarOpen) setSidebarOpen(false);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 9,
                cursor: "pointer",
                background: active ? "rgba(0,194,255,0.14)" : "transparent",
                color: active ? "#fff" : "#8CA0D0",
                fontWeight: active ? 600 : 500,
                borderLeft: active ? "3px solid #00C2FF" : "3px solid transparent",
                transition: "all 0.2s ease",
              }}
            >
              <Icon size={16} color={active ? "#00C2FF" : "#8CA0D0"} />
              <span style={{ fontSize: 13.5 }}>{displayLabel}</span>
            </div>
          );
        })}
      </nav>

      <div style={{ marginTop: "auto", paddingTop: 12, flexShrink: 0 }}>
        <button
          onClick={onLogout}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            background: "rgba(240,68,56,0.15)",
            color: "#F04438",
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
            fontWeight: 600,
            fontSize: 13,
          }}
        >
          <LogOut size={16} /> Log Out
        </button>
      </div>
    </aside>
  );
}
