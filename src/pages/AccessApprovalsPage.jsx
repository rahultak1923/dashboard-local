import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  Save,
  UserCheck,
} from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";
import { apiRequest } from "../api";
import {
  PERM_SCRIPT_URL,
  ADMIN_SECRET,
  APPROVAL_STORAGE_KEY,
  EMPLOYEE_PERMISSION_FIELDS,
  DEFAULT_EMPLOYEE_PERMISSIONS,
} from "../config/portalNavConfig";

export function getSavedApprovalsMap() {
  try {
    return JSON.parse(localStorage.getItem(APPROVAL_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export default function AccessApprovalsPage({ currentUser, userPermissions }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [approvalsMap, setApprovalsMap] = useState(() => getSavedApprovalsMap());
  const [savingKey, setSavingKey] = useState("");
  const [savingAll, setSavingAll] = useState(false);
  const [statusBanner, setStatusBanner] = useState("");

  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const currentEmailKey = String(currentUser?.email || "").trim().toLowerCase();
  const canAccessApprovals =
    isAdmin ||
    Boolean(userPermissions?.canManageApprovals) ||
    Boolean(approvalsMap?.[currentEmailKey]?.canManageApprovals);

  const getEmpKey = (emp) =>
    (emp.email || emp._id || emp.id || "").toString().trim().toLowerCase();

 const fetchEmployeesAndPermissions = useCallback(async () => {
    try {
      setLoading(true);
      setStatusBanner("");

      const [empData, permRes] = await Promise.all([
        apiRequest("/employees").catch(() => []),
        fetch(`${PERM_SCRIPT_URL}?action=getPermissions&t=${Date.now()}`, {
          method: "GET",
          redirect: "follow",
        })
          .then((res) => res.json())
          .catch(() => ({})),
      ]);

      const sheetMap = permRes?.permissionsMap || {};
      const localMap = getSavedApprovalsMap();

      let list = Array.isArray(empData) ? empData : [];
      if (list.length === 0) {
        const allEmails = Array.from(
          new Set([...Object.keys(sheetMap), ...Object.keys(localMap)])
        );
        list = allEmails.map((email) => ({
          email,
          name: sheetMap[email]?.name || email.split("@")[0],
          role: "Employee",
        }));
      }

      const merged = {};
      list.forEach((emp) => {
        const k = getEmpKey(emp);
        if (k) {
          merged[k] = {
            ...DEFAULT_EMPLOYEE_PERMISSIONS,
            ...(localMap[k] || {}),
            ...(sheetMap[k] || {}),
          };
        }
      });

      setEmployees(list);
      setApprovalsMap(merged);
      localStorage.setItem(APPROVAL_STORAGE_KEY, JSON.stringify(merged));
    } catch (err) {
      alert("Employees ya permissions load karne me error: " + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployeesAndPermissions();
  }, [fetchEmployeesAndPermissions]);

  const togglePermission = (emp, permKey) => {
    const k = getEmpKey(emp);
    if (!k) return;

    setApprovalsMap((prev) => {
      const currentPerms = { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...(prev[k] || {}) };
      const updated = {
        ...prev,
        [k]: {
          ...currentPerms,
          [permKey]: !currentPerms[permKey],
        },
      };
      localStorage.setItem(APPROVAL_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const pushPermissionToSheet = async (emp, perms) => {
    const k = getEmpKey(emp);
    const res = await fetch(PERM_SCRIPT_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "savePermission",
        adminKey: ADMIN_SECRET,
        email: k,
        name: emp.name || "",
        permissions: perms,
      }),
    });

    const rawText = await res.text();
    let result;
    try {
      result = JSON.parse(rawText);
    } catch {
      throw new Error("Apps Script mein New Version deploy karein.");
    }

    if (!result.success) {
      throw new Error(result.message || result.error || "Save failed");
    }
  };

  const handleSaveEmployeeApproval = async (emp) => {
    const k = getEmpKey(emp);
    if (!k) {
      alert("Is employee ki email ID missing hai.");
      return;
    }

    const perms = { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...(approvalsMap[k] || {}) };

    try {
      setSavingKey(k);
      setStatusBanner("");
      await pushPermissionToSheet(emp, perms);
      localStorage.setItem(APPROVAL_STORAGE_KEY, JSON.stringify(approvalsMap));
      setStatusBanner(`${emp.name || emp.email} ke approvals save ho gaye!`);
    } catch (err) {
      alert("Approval save error: " + err.message);
    } finally {
      setSavingKey("");
    }
  };

  const handleSaveAll = async () => {
    const validEmployees = employees.filter((emp) => Boolean(getEmpKey(emp)));
    if (validEmployees.length === 0) return;

    try {
      setSavingAll(true);
      setStatusBanner("");

      for (const emp of validEmployees) {
        const k = getEmpKey(emp);
        const perms = { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...(approvalsMap[k] || {}) };
        await pushPermissionToSheet(emp, perms);
      }

      localStorage.setItem(APPROVAL_STORAGE_KEY, JSON.stringify(approvalsMap));
      setStatusBanner("Sabhi employees ki approval settings save ho gayi hain!");
    } catch (err) {
      alert("Bulk save error: " + err.message);
    } finally {
      setSavingAll(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return employees;
    return employees.filter(
      (emp) =>
        String(emp.name || "").toLowerCase().includes(term) ||
        String(emp.email || "").toLowerCase().includes(term) ||
        String(emp.department || "").toLowerCase().includes(term) ||
        String(emp.designation || emp.role || "").toLowerCase().includes(term)
    );
  }, [employees, searchTerm]);

  if (!canAccessApprovals) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: T.textFaint, fontFamily: bodyFont }}>
        Access Denied — Ye page sirf Admin ya approved users ke liye hai.
      </div>
    );
  }

  if (!canAccessApprovals) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: T.textFaint, fontFamily: bodyFont }}>
        Access Denied — Ye page sirf Admin ke liye hai.
      </div>
    );
  }

  return (
    <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <PageHeader
          title="Employee Access & Approvals"
          subtitle="Jis option ko allow karenge wahi employee ko sidebar me show hoga"
        />

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={fetchEmployeesAndPermissions}
            disabled={loading || savingAll}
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
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={loading || savingAll}
            style={{ ...primaryBtn, display: "flex", alignItems: "center", gap: 6 }}
          >
            <Save size={14} /> {savingAll ? "Saving All..." : "Save All Approvals"}
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          style={{
            padding: "10px 14px",
            background: T.goodSoft,
            color: T.good,
            borderRadius: 8,
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <CheckCircle2 size={15} /> {statusBanner}
        </div>
      )}

      <div
        style={cardStyle({
          padding: "12px 16px",
          marginBottom: 18,
          display: "flex",
          alignItems: "center",
          gap: 8,
        })}
      >
        <Search size={15} color={T.textFaint} />
        <input
          type="text"
          placeholder="Search employee by name, email, department or role..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            border: "none",
            outline: "none",
            width: "100%",
            fontSize: 13.5,
            background: "transparent",
            color: T.text,
          }}
        />
      </div>

      {loading ? (
        <div style={{ padding: 60, textAlign: "center", color: T.textFaint }}>
          Database se employees load ho rahe hain...
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div style={cardStyle({ padding: 40, textAlign: "center", color: T.textFaint })}>
          Koi employee record nahi mila.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {filteredEmployees.map((emp, idx) => {
            const k = getEmpKey(emp);
            const perms = { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...(approvalsMap[k] || {}) };
            const approvedCount = EMPLOYEE_PERMISSION_FIELDS.filter((f) => perms[f.key]).length;

            return (
              <div
                key={emp._id || k || idx}
                style={cardStyle({
                  padding: 18,
                  border: `1px solid ${T.border}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                })}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: "50%",
                        background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: 16,
                        overflow: "hidden",
                        flexShrink: 0,
                      }}
                    >
                      {emp.photoUrl ? (
                        <img
                          src={emp.photoUrl}
                          alt={emp.name}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : emp.name ? (
                        emp.name.slice(0, 2).toUpperCase()
                      ) : (
                        "EM"
                      )}
                    </div>

                    <div>
                      <div
                        style={{
                          fontFamily: displayFont,
                          fontSize: 16,
                          fontWeight: 700,
                          color: T.text,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        {emp.name || "Unknown"}
                        <span
                          style={{
                            fontFamily: monoFont,
                            fontSize: 11,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: T.bg,
                            color: T.primary,
                            border: `1px solid ${T.border}`,
                          }}
                        >
                          {approvedCount}/{EMPLOYEE_PERMISSION_FIELDS.length} Approved
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: T.textSoft }}>
                        {emp.designation || emp.role || "Team Member"} • {emp.department || "General"} •{" "}
                        <span style={{ color: T.textFaint }}>{emp.email}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingKey === k || savingAll}
                    onClick={() => handleSaveEmployeeApproval(emp)}
                    style={{
                      ...primaryBtn,
                      padding: "8px 14px",
                      fontSize: 12.5,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <UserCheck size={14} /> {savingKey === k ? "Saving..." : "Save Approval"}
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
                    gap: 10,
                    background: T.bg,
                    padding: 12,
                    borderRadius: 10,
                    border: `1px solid ${T.border}`,
                  }}
                >
                  {EMPLOYEE_PERMISSION_FIELDS.map((field) => {
                    const allowed = Boolean(perms[field.key]);
                    return (
                      <label
                        key={field.key}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          padding: "8px 11px",
                          borderRadius: 8,
                          background: T.surface,
                          border: `1px solid ${allowed ? T.primary : T.border}`,
                          cursor: "pointer",
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: allowed ? T.text : T.textSoft,
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <ShieldCheck size={14} color={allowed ? T.good : T.textFaint} />
                          {field.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={allowed}
                          onChange={() => togglePermission(emp, field.key)}
                          style={{ width: 15, height: 15, accentColor: T.primary, cursor: "pointer" }}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}