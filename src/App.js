import React, { useState, useEffect } from "react";
import { Search, ChevronDown, Menu, LogOut, User, LayoutGrid } from "lucide-react";
import { T, bodyFont, displayFont, responsiveCSS, cardStyle } from "./theme";
import OverviewPage from "./pages/OverviewPage";
import TaskManagerPage from "./pages/TaskManagerPage";
import EmployeesPage from "./pages/EmployeesPage";
import AddEmployeePage from "./pages/AddEmployeePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProfilePage from "./pages/ProfilePage";
import EmployeeDetailsPage from "./pages/EmployeeDetailsPage";
import AccessApprovalsPage from "./pages/AccessApprovalsPage";
import Sidebar, { resolveUserPermissions } from "./components/Sidebar";
import RatingsPage from "./pages/RatingsPage";
import BlogsPage from "./pages/BlogsPage";
import BlogEditorPage from "./pages/BlogEditorPage";
import AttendancePage from "./pages/AttendancePage";
import LeaveManagementPage from "./pages/LeaveManagementPage";
import HiringPage from "./pages/HiringPage";
import ChatbotLogsPage from "./pages/ChatbotLogsPage";
import SeoAuditsPage from "./pages/SeoAuditsPage";
import { PERM_SCRIPT_URL, APPROVAL_STORAGE_KEY } from "./config/portalNavConfig";
import SocialMediaPostingPage from "./pages/SocialMediaPostingPage";
import SeoTasksPage from "./pages/SeoTasksPage";
import LeaveApprovalsPage from "./pages/LeaveApprovalsPage";
import WeeklyTaskCalendarPage from "./pages/WeeklyTaskCalendarPage";
import ClientContentPlannerPage from "./pages/ClientContentPlannerPage";
import SocialMediaWorkingSheetPage from "./pages/SocialMediaWorkingSheetPage";
import CreateWorkingSheetPage from "./pages/CreateWorkingSheetPage";

export default function ITDashboard() {
  const [isAuthed, setIsAuthed] = useState(false);
  const [authView, setAuthView] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);
  const [userPermissions, setUserPermissions] = useState(() => resolveUserPermissions(null));

  const [page, setPage] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [range, setRange] = useState("24h");

  const [employeesList, setEmployeesList] = useState([]);
  const [editingBlog, setEditingBlog] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const user = localStorage.getItem("user");
    if (token && user) {
      try {
        setIsAuthed(true);
        const parsedUser = JSON.parse(user);
        setCurrentUser(parsedUser);
        setUserPermissions(resolveUserPermissions(parsedUser));
      } catch (e) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      }
    }
  }, []);

  useEffect(() => {
    const email = String(currentUser?.email || "").trim().toLowerCase();
    const isAdminUser = String(currentUser?.role || "").toLowerCase() === "admin";

    if (!currentUser || isAdminUser || !email) {
      setUserPermissions(resolveUserPermissions(currentUser));
      return;
    }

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
        const nextPerms = { ...resolveUserPermissions(currentUser), ...data.permissions };
        setUserPermissions(nextPerms);
        try {
          const map = JSON.parse(localStorage.getItem(APPROVAL_STORAGE_KEY) || "{}");
          map[email] = nextPerms;
          localStorage.setItem(APPROVAL_STORAGE_KEY, JSON.stringify(map));
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [currentUser]);

  useEffect(() => {
    if (!isAuthed) return;
    const healthUrl = "https://localdashboad-backend.onrender.com/";
    const ping = () => fetch(healthUrl, { cache: "no-store" }).catch(() => {});
    ping();
    const id = setInterval(ping, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, [isAuthed]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setIsAuthed(false);
    setCurrentUser(null);
    setUserPermissions(resolveUserPermissions(null));
    setAuthView("login");
    setProfileMenuOpen(false);
    setPage("Overview");
  };

  const handleLoginSuccess = (userData) => {
    setIsAuthed(true);
    setCurrentUser(userData);
    setUserPermissions(resolveUserPermissions(userData));
    setPage("Overview");
  };

  const handleAddSuccess = (newEmp) => {
    setEmployeesList((prev) => [newEmp, ...prev]);
    setPage("Employees");
  };

  if (!isAuthed) {
    return (
      <div style={{ fontFamily: bodyFont, color: T.text }}>
        <style>{responsiveCSS}</style>
        {authView === "login" ? (
          <LoginPage
            onLoginSuccess={handleLoginSuccess}
            onGoRegister={() => setAuthView("register")}
          />
        ) : (
          <RegisterPage
            onRegisterSuccess={() => setAuthView("login")}
            onGoLogin={() => setAuthView("login")}
          />
        )}
      </div>
    );
  }

  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";

  const traffic = [
    { t: "00:00", in: 240, out: 180 },
    { t: "02:00", in: 210, out: 160 },
    { t: "04:00", in: 190, out: 140 },
    { t: "06:00", in: 260, out: 200 },
  ];
  const latency = [
    { t: "Mon", ms: 42 },
    { t: "Tue", ms: 38 },
    { t: "Wed", ms: 51 },
  ];
  const fleet = [
    { name: "api-gateway-01", region: "us-east-1", status: "online", load: 42, icon: LayoutGrid },
  ];
  const tickets = [
    { id: "TCK-2291", subject: "VPN drops for remote team", client: "Meridian", priority: "High", age: "2h" },
  ];
  const totalIn = 5400;

  return (
    <div style={{ fontFamily: bodyFont, color: T.text, height: "100vh", overflow: "hidden" }}>
      <style>{`
        ${responsiveCSS}
        @media (min-width: 992px) {
          .hamburger-btn { display: none !important; }
        }
      `}</style>

      <div
        className="app-shell"
        style={{ background: `radial-gradient(1200px 600px at 100% -10%, #E1EEFF 0%, ${T.bg} 45%)` }}
      >
        <div
          className={`sidebar-overlay ${sidebarOpen ? "open" : ""}`}
          onClick={() => setSidebarOpen(false)}
        />

        <Sidebar
          currentPage={page}
          setPage={setPage}
          onLogout={handleLogout}
          currentUser={currentUser}
          userPermissions={userPermissions}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        />

        <main
          className="main"
          style={{ flex: 1, height: "100vh", overflowY: "auto", display: "flex", flexDirection: "column" }}
        >
          <div className="topbar">
            <div
              className="topbar-title"
              style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}
            >
              <button
                onClick={() => setSidebarOpen(true)}
                className="hamburger-btn"
                style={{
                  background: T.surface,
                  border: `1px solid ${T.border}`,
                  borderRadius: 10,
                  width: 36,
                  height: 36,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Menu size={16} />
              </button>
              <div>
                <h1 style={{ fontFamily: displayFont, fontSize: 20, fontWeight: 600, margin: 0, color: T.text }}>
                  {page === "Overview" && "Operations Overview"}
                  {page === "Tasks" && "Task Board & Assignment"}
                  {page === "Employees" && "Employee Directory & CRM"}
                  {page === "EmployeeDetails" && "Employee Details (Database)"}
                  {page === "AddEmployee" && "Register New Employee"}
                  {page === "Approvals" && "Employee Access & Approvals"}
                  {page === "Attendance" && "Biometric Attendance & Logs"}
                  {page === "Leaves" && "Leave Management"}
                  {page === "Blogs" && "Blogs & Content Publishing"}
                  {page === "BlogEditor" && (editingBlog ? "Edit Blog Post" : "Write New Blog")}
                  {page === "Ratings" && "Performance & Ratings"}
                  {page === "Profile" && "My Account Profile"}
                  {page === "Hiring" && "Hiring & Job Applications"}
                  {page === "ChatbotLogs" && "Chotu AI Chat Logs"}
                  {page === "SeoAudits" && "SEO Audit Leads"}
                  {page === "SocialMediaPosting" && "Social Media Posting"}
                  {page === "SeoTasks" && "SEO Task Board"}
                  {page === "TaskCalendar" && "Weekly Task Calendar (Mon – Sat)"}
                  {page === "ContentPlanner" && "Client Content Planner"}
                  {page === "SocialWorkingSheet" && "Social Media Working Sheet"}
                  {page === "CreateWorkingSheet" && "Create Working Sheet"}
                </h1>
                <p style={{ fontFamily: bodyFont, fontSize: 12.5, color: T.textSoft, margin: "2px 0 0" }}>
                  {isAdmin ? "Admin Management Console" : "Employee Portal"}
                </p>
              </div>
            </div>

            <div className="topbar-actions" style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#ffffff",
                  border: `1px solid ${T.border}`,
                  borderRadius: 10,
                  padding: "6px 12px",
                  width: 250,
                }}
              >
                <Search size={15} color={T.textFaint} />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    width: "100%",
                    fontSize: 13,
                    fontFamily: bodyFont,
                    color: T.text,
                  }}
                />
              </div>

              <div style={{ position: "relative" }}>
                <div
                  style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}
                  onClick={() => setProfileMenuOpen((v) => !v)}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: "50%",
                      background: `linear-gradient(135deg, ${T.primary}, ${T.sky})`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                      fontFamily: displayFont,
                      fontWeight: 600,
                      fontSize: 13,
                    }}
                  >
                    {currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : "DW"}
                  </div>
                  <ChevronDown
                    size={14}
                    color={T.textSoft}
                    style={{ transform: profileMenuOpen ? "rotate(180deg)" : "none" }}
                  />
                </div>

                {profileMenuOpen && (
                  <div
                    className="profile-menu"
                    style={cardStyle({
                      padding: 6,
                      position: "absolute",
                      right: 0,
                      top: 45,
                      width: 170,
                      zIndex: 100,
                    })}
                  >
                    {(isAdmin || userPermissions.canEditProfile) && (
                      <div
                        onClick={() => {
                          setPage("Profile");
                          setProfileMenuOpen(false);
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 10px",
                          cursor: "pointer",
                          color: T.text,
                          fontSize: 13,
                          fontWeight: 600,
                          borderRadius: 6,
                          borderBottom: `1px solid ${T.border}`,
                        }}
                      >
                        <User size={15} color={T.primary} /> My Profile
                      </div>
                    )}

                    <div
                      onClick={handleLogout}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        cursor: "pointer",
                        color: T.bad,
                        fontSize: 13,
                        fontWeight: 600,
                        borderRadius: 6,
                        marginTop: 4,
                      }}
                    >
                      <LogOut size={15} /> Log Out
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div style={{ width: "100%", boxSizing: "border-box" }}>
            {page === "Overview" &&
              (isAdmin || userPermissions.canViewOverview ? (
                <OverviewPage
                  traffic={traffic}
                  latency={latency}
                  fleet={fleet}
                  tickets={tickets}
                  totalIn={totalIn}
                  range={range}
                  setRange={setRange}
                  goto={(target) => setPage(target)}
                  currentUser={currentUser}
                />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Overview access admin ne block kiya hai.
                </div>
              ))}

            {page === "Tasks" &&
              (isAdmin || userPermissions.canViewTasks ? (
                <TaskManagerPage currentUser={currentUser} searchQuery={searchQuery} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

            {page === "SocialMediaPosting" &&
              (isAdmin || userPermissions.canViewSocialMediaPosting ? (
                <SocialMediaPostingPage currentUser={currentUser} searchQuery={searchQuery} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

            {page === "Employees" &&
              (isAdmin || userPermissions.canViewEmployeesSheet ? (
                <EmployeesPage
                  employeesList={employeesList}
                  onNavigateToAdd={() => setPage("AddEmployee")}
                />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

            {page === "EmployeeDetails" &&
              (isAdmin || userPermissions.canViewEmployeeDetails ? (
                <EmployeeDetailsPage />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

            {page === "AddEmployee" &&
              (isAdmin || userPermissions.canViewEmployeesSheet ? (
                <AddEmployeePage
                  onBack={() => setPage("Employees")}
                  onAddSuccess={handleAddSuccess}
                />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

            {page === "Approvals" &&
              (isAdmin || userPermissions.canManageApprovals ? (
                <AccessApprovalsPage currentUser={currentUser} userPermissions={userPermissions} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

            {page === "Attendance" &&
              (isAdmin || userPermissions.canViewAttendance ? (
                <AttendancePage currentUser={currentUser} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Attendance access admin ne block kiya hai.
                </div>
              ))}

            {page === "Leaves" &&
              (isAdmin || userPermissions.canRequestLeave ? (
                <LeaveManagementPage currentUser={currentUser} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Leave request access admin ne block kiya hai.
                </div>
              ))}

              {page === "LeaveApprovals" &&
  (isAdmin || userPermissions.canApproveLeaves ? (
    <LeaveApprovalsPage currentUser={currentUser} />
  ) : (
    <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
      Access Denied
    </div>
  ))}

  {page === "SocialWorkingSheet" &&
  (isAdmin || userPermissions.canViewTasks ? (
    <SocialMediaWorkingSheetPage currentUser={currentUser} searchQuery={searchQuery} />
  ) : (
    <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
      Access Denied
    </div>
  ))}

  {page === "CreateWorkingSheet" &&
  (isAdmin || userPermissions.canViewTasks ? (
    <CreateWorkingSheetPage searchQuery={searchQuery} />
  ) : (
    <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
      Access Denied
    </div>
  ))}

            {page === "Blogs" &&
              (isAdmin || userPermissions.canPublishBlogs ? (
                <BlogsPage
                  onNavigateCreate={() => {
                    setEditingBlog(null);
                    setPage("BlogEditor");
                  }}
                  onNavigateEdit={(blog) => {
                    setEditingBlog(blog);
                    setPage("BlogEditor");
                  }}
                />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Blogs access admin ne block kiya hai.
                </div>
              ))}

            {page === "BlogEditor" &&
              (isAdmin || userPermissions.canPublishBlogs ? (
                <BlogEditorPage
                  currentUser={currentUser}
                  editingBlog={editingBlog}
                  onBack={() => {
                    setEditingBlog(null);
                    setPage("Blogs");
                  }}
                  onSaveSuccess={() => {
                    setEditingBlog(null);
                    setPage("Blogs");
                  }}
                />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Blog editor access admin ne block kiya hai.
                </div>
              ))}

            {page === "Ratings" &&
              (isAdmin || userPermissions.canViewRatings ? (
                <RatingsPage currentUser={currentUser} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Performance & Ratings access admin ne block kiya hai.
                </div>
              ))}

            {page === "Profile" &&
              (isAdmin || userPermissions.canEditProfile ? (
                <ProfilePage
                  onBack={() => setPage("Overview")}
                  onProfileUpdated={(updated) => setCurrentUser(updated)}
                />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Profile access admin ne block kiya hai.
                </div>
              ))}

            {page === "Hiring" &&
              (isAdmin || userPermissions.canViewHiring ? (
                <HiringPage />
              ) : (
                <div style={{ padding: 40, textAlign: "center" }}>Access Denied</div>
              ))}

            {page === "ChatbotLogs" &&
              (isAdmin || userPermissions.canViewChatbotLogs ? (
                <ChatbotLogsPage />
              ) : (
                <div style={{ padding: 40, textAlign: "center" }}>Access Denied</div>
              ))}

            {page === "SeoAudits" &&
              (isAdmin || userPermissions.canViewSeoAudits ? (
                <SeoAuditsPage />
              ) : (
                <div style={{ padding: 40, textAlign: "center" }}>Access Denied</div>
              ))}

            {page === "SeoTasks" &&
              (isAdmin || userPermissions.canViewSeoTasks ? (
                <SeoTasksPage currentUser={currentUser} searchQuery={searchQuery} />
              ) : (
                <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
                  Access Denied
                </div>
              ))}

              {page === "TaskCalendar" &&
  (isAdmin || userPermissions.canViewTasks ? (
    <WeeklyTaskCalendarPage currentUser={currentUser} searchQuery={searchQuery} />
  ) : (
    <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
      Access Denied
    </div>
  ))}

  {page === "ContentPlanner" &&
  (isAdmin || userPermissions.canViewTasks ? (
    <ClientContentPlannerPage currentUser={currentUser} />
  ) : (
    <div style={{ padding: 40, textAlign: "center", color: T.textFaint }}>
      Access Denied
    </div>
  ))}
          </div>
        </main>
      </div>
    </div>
  );
}
