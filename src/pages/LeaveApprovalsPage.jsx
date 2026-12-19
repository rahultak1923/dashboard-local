import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Calendar,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  User,
} from "lucide-react";
import {
  T,
  bodyFont,
  displayFont,
  monoFont,
  cardStyle,
  primaryBtn,
  PageHeader,
} from "../theme";
import { PERM_SCRIPT_URL, ADMIN_SECRET } from "../config/portalNavConfig";

export default function LeaveApprovalsPage({ currentUser }) {
  const user = useMemo(() => {
    if (currentUser) return currentUser;
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, [currentUser]);

  const isMainAdmin = String(user?.role || "").toLowerCase() === "admin";
  const userEmail = (user?.email || "").trim().toLowerCase();

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [adminReplies, setAdminReplies] = useState({});

  const fetchAllLeaves = useCallback(async () => {
    if (!PERM_SCRIPT_URL || !PERM_SCRIPT_URL.startsWith("http")) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const params = new URLSearchParams({
        action: "getLeaves",
        role: isMainAdmin ? "admin" : "employee",
        email: userEmail,
        t: String(Date.now()),
      });

      if (isMainAdmin) {
        params.set("adminKey", ADMIN_SECRET);
      }

      const res = await fetch(`${PERM_SCRIPT_URL}?${params.toString()}`, {
        method: "GET",
        redirect: "follow",
      });
      const data = await res.json();

      if (Array.isArray(data)) {
        setLeaves(data);
        const initialReplies = {};
        data.forEach((item) => {
          if (item.requestId) {
            initialReplies[item.requestId] = item.adminReply || "";
          }
        });
        setAdminReplies(initialReplies);
      } else {
        setLeaves([]);
      }
    } catch (err) {
      console.error("Error fetching leaves:", err);
      setFeedbackMsg("Leave records load karne mein dikkat aayi.");
    } finally {
      setLoading(false);
    }
  }, [isMainAdmin, userEmail]);

  useEffect(() => {
    fetchAllLeaves();
  }, [fetchAllLeaves]);

  const handleDecision = async (requestId, nextStatus) => {
    const replyText = (adminReplies[requestId] || "").trim();

    try {
      setActionLoadingId(requestId);
      setFeedbackMsg("");

      const payload = {
        action: "updateLeave",
        adminKey: isMainAdmin ? ADMIN_SECRET : "",
        approverEmail: userEmail,
        requestId,
        status: nextStatus,
        adminReply: replyText,
      };

      const res = await fetch(PERM_SCRIPT_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      let result;
      try {
        result = JSON.parse(rawText);
      } catch {
        alert("Apps Script mein New Version deploy karein.");
        return;
      }

      if (result.success || result.status === "success") {
        setFeedbackMsg(`Request ${requestId} marked as ${nextStatus}.`);
        fetchAllLeaves();
      } else {
        alert(
          "Update error: " +
            (result.message || result.error || JSON.stringify(result))
        );
      }
    } catch (err) {
      alert("Status update karne mein error aayi: " + err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const stats = useMemo(() => {
    const total = leaves.length;
    const pending = leaves.filter((l) => String(l.status).toLowerCase() === "pending").length;
    const approved = leaves.filter((l) => String(l.status).toLowerCase() === "approved").length;
    const rejected = leaves.filter((l) => String(l.status).toLowerCase() === "rejected").length;
    return { total, pending, approved, rejected };
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    return leaves.filter((item) => {
      const matchesStatus =
        statusFilter === "All" ||
        String(item.status || "Pending").toLowerCase() === statusFilter.toLowerCase();
      const term = searchTerm.toLowerCase();
      const matchesSearch =
        !term ||
        String(item.name || "").toLowerCase().includes(term) ||
        String(item.email || "").toLowerCase().includes(term) ||
        String(item.leaveType || "").toLowerCase().includes(term) ||
        String(item.comment || "").toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [leaves, statusFilter, searchTerm]);

  const getStatusBadge = (status) => {
    const s = String(status || "Pending").toLowerCase();
    if (s === "approved") {
      return { bg: T.goodSoft, color: T.good, icon: <CheckCircle2 size={12} />, label: "Approved" };
    }
    if (s === "rejected") {
      return { bg: T.badSoft, color: T.bad, icon: <XCircle size={12} />, label: "Rejected" };
    }
    return { bg: T.warnSoft, color: T.warn, icon: <Clock size={12} />, label: "Pending" };
  };

  return (
    <div style={{ width: "100%", padding: "0 10px 40px 10px", fontFamily: bodyFont }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <PageHeader
          title="Leave Approvals"
          subtitle="Employees ki leave requests dekhein, message padhein, reply bhejein aur approve/reject karein"
        />
        <button
          onClick={fetchAllLeaves}
          style={{ ...primaryBtn, background: T.surface, color: T.text, border: `1px solid ${T.border}`, display: "flex", alignItems: "center", gap: 6 }}
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {feedbackMsg && (
        <div style={{ padding: "10px 14px", background: T.goodSoft, color: T.good, borderRadius: 8, marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
          {feedbackMsg}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14, marginBottom: 20 }}>
        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <Calendar size={22} color={T.primary} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Total Requests</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700 }}>{stats.total}</div>
          </div>
        </div>
        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <Clock size={22} color={T.warn} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Pending</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700, color: T.warn }}>{stats.pending}</div>
          </div>
        </div>
        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <CheckCircle2 size={22} color={T.good} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Approved</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700, color: T.good }}>{stats.approved}</div>
          </div>
        </div>
        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <XCircle size={22} color={T.bad} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Rejected</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700, color: T.bad }}>{stats.rejected}</div>
          </div>
        </div>
      </div>

      <div style={cardStyle({ padding: "14px 18px", marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 })}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["All", "Pending", "Approved", "Rejected"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              style={{ border: "none", cursor: "pointer", padding: "6px 14px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, background: statusFilter === st ? T.primary : T.bg, color: statusFilter === st ? "#fff" : T.textSoft }}
            >
              {st}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 9, padding: "7px 12px", width: "100%", maxWidth: 280 }}>
          <Search size={14} color={T.textFaint} />
          <input
            type="text"
            placeholder="Search employee, type or comment..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ border: "none", outline: "none", background: "transparent", width: "100%", fontSize: 13, color: T.text }}
          />
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 50, textAlign: "center", color: T.textFaint }}>Leave requests load ho rahi hain...</div>
      ) : filteredLeaves.length === 0 ? (
        <div style={cardStyle({ padding: 45, textAlign: "center", color: T.textFaint })}>Koi leave request nahi mili.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {filteredLeaves.map((item, idx) => {
            const badge = getStatusBadge(item.status);
            const isBusy = actionLoadingId === item.requestId;

            return (
              <div key={item.requestId || idx} style={cardStyle({ padding: 18, border: `1px solid ${T.border}`, display: "flex", flexDirection: "column", gap: 12 })}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontFamily: monoFont, fontSize: 11.5, color: T.primary, fontWeight: 700 }}>{item.requestId}</span>
                      <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 700, background: badge.bg, color: badge.color, display: "inline-flex", alignItems: "center", gap: 4 }}>
                        {badge.icon} {badge.label}
                      </span>
                      <span style={{ padding: "3px 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 700, background: T.bg, color: T.textSoft }}>
                        {item.leaveType}
                      </span>
                    </div>

                    <div style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: T.text, display: "flex", alignItems: "center", gap: 6 }}>
                      <User size={14} color={T.primary} />
                      {item.name || "Employee"}{" "}
                      <span style={{ fontWeight: 400, fontSize: 12, color: T.textFaint }}>({item.email})</span>
                    </div>
                  </div>

                  <div style={{ fontFamily: monoFont, fontSize: 12.5, color: T.text, fontWeight: 600 }}>
                    {item.fromDate} → {item.toDate}
                  </div>
                </div>

                <div style={{ background: T.bg, padding: "10px 14px", borderRadius: 9, fontSize: 13, color: T.text, border: `1px solid ${T.border}` }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: T.textSoft, marginBottom: 3, display: "flex", alignItems: "center", gap: 5 }}>
                    <FileText size={12} color={T.primary} /> Employee Comment:
                  </div>
                  {item.comment || "—"}
                </div>

                <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: T.textSoft }}>
                    Message / Reply for Employee
                  </label>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <input
                      type="text"
                      placeholder="Employee ko message ya reason likhein..."
                      value={adminReplies[item.requestId] ?? ""}
                      onChange={(e) =>
                        setAdminReplies((prev) => ({ ...prev, [item.requestId]: e.target.value }))
                      }
                      style={{ flex: 1, minWidth: 220, padding: "9px 12px", borderRadius: 8, border: `1px solid ${T.border}`, background: T.bg, fontSize: 13, color: T.text }}
                    />

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(item.requestId, "Approved")}
                      style={{ ...primaryBtn, background: T.good, color: "#fff", padding: "9px 14px", fontSize: 12.5 }}
                    >
                      Approve
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(item.requestId, "Rejected")}
                      style={{ ...primaryBtn, background: T.bad, color: "#fff", padding: "9px 14px", fontSize: 12.5 }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}