import React, { useState, useEffect, useMemo } from "react";
import {
  Activity,
  Search,
  RefreshCw,
  ExternalLink,
  Phone,
  Mail,
  Globe,
  TrendingUp,
  AlertTriangle,
  MessageCircle,
} from "lucide-react";
import { T, bodyFont, displayFont, monoFont, cardStyle, primaryBtn, PageHeader } from "../theme";

// Aapki website ke SEO Audit page ka hi live Apps Script URL:
const SEO_AUDIT_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxTTN8arqZRbUw8-U6cIOojAoU3Lgyg3qo1Hg428UUxFzXG3S21uAS8tJ5Z8T5u7rJW/exec";

const normalizeAuditRow = (raw, idx) => {
  const getCol = (...keys) => {
    for (const k of keys) {
      if (raw[k] !== undefined && raw[k] !== "") return raw[k];
      const found = Object.keys(raw).find((rk) =>
        rk.trim().toLowerCase().includes(k.toLowerCase())
      );
      if (found && raw[found] !== undefined && raw[found] !== "") return raw[found];
    }
    return "";
  };

  const rawScore = String(getCol("score", "seo score", "result", "percentage") || "0").trim();
  
  // "/" se pehle wala exact score nikalein (e.g., "89/100" -> 89)
  const firstPart = rawScore.includes("/") ? rawScore.split("/")[0] : rawScore;
  let numericScore = parseInt(firstPart.replace(/[^0-9]/g, ""), 10) || 0;

  // Safety cap: Score hamesha 0 se 100 ke beech hi rahega
  if (numericScore > 100) {
    numericScore = parseInt(String(numericScore).slice(0, 2), 10) || 0;
  }

  return {
    rowNumber: raw.rowNumber || idx + 2,
    name: String(getCol("name", "full name", "user") || "Website Owner"),
    email: String(getCol("email", "mail")),
    phone: String(getCol("phone", "whatsapp", "mobile", "contact")),
    website: String(getCol("website", "url", "domain", "site")),
    scoreText: `${numericScore}/100`,
    scoreNum: numericScore,
    status: String(getCol("status") || "New").trim(),
    createdAt: getCol("timestamp", "date", "time", "created"),
  };
};

export default function SeoAuditsPage() {
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [scoreFilter, setScoreFilter] = useState("All"); // All | Low (<80) | High (80+)

  const fetchAudits = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${SEO_AUDIT_SCRIPT_URL}?t=${Date.now()}`, {
        method: "GET",
        redirect: "follow",
      });
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.audits || [];
      setAudits(list.map(normalizeAuditRow));
    } catch (err) {
      console.error("SEO Audit fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudits();
  }, []);

  const handleStatusChange = async (rowNumber, newStatus) => {
    setAudits((prev) => prev.map((a) => (a.rowNumber === rowNumber ? { ...a, status: newStatus } : a)));
    try {
      await fetch(SEO_AUDIT_SCRIPT_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "updateAuditStatus",
          rowNumber,
          status: newStatus,
        }),
      });
    } catch (err) {}
  };

  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        a.name.toLowerCase().includes(q) ||
        a.website.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q);

      if (scoreFilter === "Low") return matchesSearch && a.scoreNum < 80;
      if (scoreFilter === "High") return matchesSearch && a.scoreNum >= 80;
      return matchesSearch;
    });
  }, [audits, searchTerm, scoreFilter]);

  const avgScore = useMemo(() => {
    if (audits.length === 0) return 0;
    const sum = audits.reduce((acc, a) => acc + a.scoreNum, 0);
    return Math.round(sum / audits.length);
  }, [audits]);

  const getScoreColor = (num) => {
    if (num >= 85) return { bg: T.goodSoft, color: T.good };
    if (num >= 75) return { bg: T.warnSoft, color: T.warn };
    return { bg: T.badSoft, color: T.bad };
  };

  const buildWhatsAppPitch = (item) => {
    const cleanPhone = String(item.phone).replace(/[^0-9]/g, "");
    const phoneWithCode = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = encodeURIComponent(
      `Hi ${item.name}, thank you for running an SEO Audit for ${item.website} on Digital Whopper! Your current SEO Health Score is ${item.scoreText}. Our SEO experts can help fix the on-page & speed issues to boost it to 95+. Would you like a free 10-min consultation?`
    );
    return `https://wa.me/${phoneWithCode}?text=${msg}`;
  };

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
          title={`SEO Audit Leads (${audits.length})`}
          subtitle="Website ke AI SEO Audit tool par check ki gayi websites, unke scores aur direct WhatsApp follow-up"
        />

        <button
          onClick={fetchAudits}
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
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh Audits
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <Globe size={22} color={T.primary} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Total Websites Audited</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700 }}>{audits.length}</div>
          </div>
        </div>

        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <AlertTriangle size={22} color={T.bad} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Hot Leads (Score &lt; 80)</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700, color: T.bad }}>
              {audits.filter((a) => a.scoreNum < 80).length}
            </div>
          </div>
        </div>

        <div style={cardStyle({ padding: 16, display: "flex", alignItems: "center", gap: 12 })}>
          <TrendingUp size={22} color={T.good} />
          <div>
            <div style={{ fontSize: 12, color: T.textFaint }}>Average SEO Score</div>
            <div style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 700, color: T.good }}>
              {avgScore} / 100
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div
        style={cardStyle({
          padding: "14px 18px",
          marginBottom: 18,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        })}
      >
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { id: "All", label: "All Audits" },
            { id: "Low", label: "Needs SEO (< 80)" },
            { id: "High", label: "Good Score (80+)" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setScoreFilter(tab.id)}
              style={{
                border: "none",
                cursor: "pointer",
                padding: "6px 13px",
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 600,
                background: scoreFilter === tab.id ? T.primary : T.bg,
                color: scoreFilter === tab.id ? "#fff" : T.textSoft,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: T.bg,
            border: `1px solid ${T.border}`,
            borderRadius: 9,
            padding: "7px 12px",
            width: 260,
          }}
        >
          <Search size={14} color={T.textFaint} />
          <input
            type="text"
            placeholder="Search website, name, phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ border: "none", outline: "none", background: "transparent", width: "100%", fontSize: 13 }}
          />
        </div>
      </div>

      {/* SEO Audits Table */}
      {loading ? (
        <div style={{ padding: 50, textAlign: "center", color: T.textFaint }}>
          SEO Audit records load ho rahe hain...
        </div>
      ) : filteredAudits.length === 0 ? (
        <div style={cardStyle({ padding: 50, textAlign: "center", color: T.textFaint })}>
          Koi SEO Audit record nahi mila.
        </div>
      ) : (
        <div style={cardStyle({ overflowX: "auto", border: `1px solid ${T.border}` })}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
            <thead>
              <tr style={{ background: T.bg, textAlign: "left", color: T.textSoft }}>
                <th style={{ padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>Client Name</th>
                <th style={{ padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>Audited Website</th>
                <th style={{ padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>SEO Score</th>
                <th style={{ padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>Contact</th>
                <th style={{ padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>Quick Pitch</th>
                <th style={{ padding: "12px 16px", borderBottom: `1px solid ${T.border}` }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredAudits.map((item, idx) => {
                const badge = getScoreColor(item.scoreNum);
                return (
                  <tr key={item.rowNumber || idx} style={{ borderBottom: `1px solid ${T.border}` }}>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ fontWeight: 700, color: T.text, fontFamily: displayFont }}>{item.name}</div>
                      {item.createdAt && (
                        <div style={{ fontSize: 11.5, color: T.textFaint, fontFamily: monoFont, marginTop: 2 }}>
                          {new Date(item.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: "12px 16px" }}>
                      <a
                        href={item.website.startsWith("http") ? item.website : `https://${item.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          color: T.primary,
                          fontWeight: 600,
                          textDecoration: "none",
                        }}
                      >
                        {item.website} <ExternalLink size={13} />
                      </a>
                    </td>

                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span
                          style={{
                            padding: "4px 10px",
                            borderRadius: 999,
                            fontFamily: monoFont,
                            fontWeight: 700,
                            fontSize: 12,
                            background: badge.bg,
                            color: badge.color,
                          }}
                        >
                          {item.scoreText}
                        </span>
                        <div
                          style={{
                            width: 60,
                            height: 6,
                            background: T.bg,
                            borderRadius: 99,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.min(100, item.scoreNum)}%`,
                              height: "100%",
                              background: badge.color,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td style={{ padding: "12px 16px", fontSize: 12.5 }}>
                      {item.phone && (
                        <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                          <Phone size={12} color={T.good} />
                          <a href={`tel:${item.phone}`} style={{ color: T.text, textDecoration: "none", fontWeight: 600 }}>
                            {item.phone}
                          </a>
                        </div>
                      )}
                      {item.email && (
                        <div style={{ display: "flex", alignItems: "center", gap: 5, color: T.textSoft }}>
                          <Mail size={12} /> {item.email}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: "12px 16px" }}>
                      {item.phone ? (
                        <a
                          href={buildWhatsAppPitch(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "6px 11px",
                            background: "#059669",
                            color: "#fff",
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 600,
                            textDecoration: "none",
                          }}
                        >
                          <MessageCircle size={13} /> Send Report
                        </a>
                      ) : (
                        <span style={{ fontSize: 12, color: T.textFaint }}>—</span>
                      )}
                    </td>

                    <td style={{ padding: "12px 16px" }}>
                      <select
                        value={item.status}
                        onChange={(e) => handleStatusChange(item.rowNumber, e.target.value)}
                        style={{
                          padding: "5px 9px",
                          borderRadius: 8,
                          border: `1px solid ${T.border}`,
                          fontSize: 12,
                          fontWeight: 600,
                          background: T.surface,
                        }}
                      >
                        <option value="New">New</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Pitch Sent">Pitch Sent</option>
                        <option value="Converted">Converted</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}