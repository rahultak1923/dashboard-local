export const PERM_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycby1-60VJkOY1l5BKI2O3Tz68m1xPfdEW8UL74t_B4JTU__8cyPaxw9joOyBZzDEUaEG/exec";

export const ADMIN_SECRET = "DW_ADMIN_2026";
export const APPROVAL_STORAGE_KEY = "dw_employee_approvals_v1";

export const PORTAL_NAV_ITEMS = [
  {
    key: "Overview",
    label: "Overview",
    permissionKey: "canViewOverview",
    defaultAllowed: true,
    adminOnly: false,
  },
  {
    key: "Tasks",
    label: "Task Board",
    permissionKey: "canViewTasks",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "TaskCalendar",
    label: "Task Calendar",
    permissionKey: "canViewTasks",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
  key: "SocialMediaPosting",
  label: "Social Media Posting",
  permissionKey: "canViewSocialMediaPosting",
  defaultAllowed: false,
  adminOnly: false,
},
{
  key: "SeoTasks",
  label: "SEO Task",
  permissionKey: "canViewSeoTasks",
  defaultAllowed: false,
  adminOnly: false,
},
  {
    key: "Employees",
    label: "Employees (Sheet)",
    permissionKey: "canViewEmployeesSheet",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "EmployeeDetails",
    label: "Employee Details (DB)",
    permissionKey: "canViewEmployeeDetails",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "Hiring",
    label: "Hiring & Resumes",
    permissionKey: "canViewHiring",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "ChatbotLogs",
    label: "Chotu AI Logs",
    permissionKey: "canViewChatbotLogs",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "SeoAudits",
    label: "SEO Audit Leads",
    permissionKey: "canViewSeoAudits",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "Approvals",
    label: "Access Approvals",
    permissionKey: "canManageApprovals",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "Attendance",
    label: "Attendance",
    permissionKey: "canViewAttendance",
    defaultAllowed: true,
    adminOnly: false,
  },
  {
    key: "Leaves",
    label: "Apply Leave",
    permissionKey: "canRequestLeave",
    defaultAllowed: true,
    adminOnly: false,
    employeeOnly: true,
  },
  {
    key: "LeaveApprovals",
    label: "Leave Approvals",
    permissionKey: "canApproveLeaves",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "Blogs",
    label: "Blogs",
    permissionKey: "canPublishBlogs",
    defaultAllowed: false,
    adminOnly: false,
  },
  {
    key: "Ratings",
    label: "Performance & Ratings",
    permissionKey: "canViewRatings",
    defaultAllowed: true,
    adminOnly: false,
  },
  {
    key: "Profile",
    label: "My Profile",
    permissionKey: "canEditProfile",
    defaultAllowed: true,
    adminOnly: false,
  },
];

const EXTRA_PERMISSION_FIELDS = [
  {
    key: "canApproveLeaves",
    label: "Approve Leaves",
    pageKey: "Leaves",
    defaultAllowed: false,
  },
];

export const EMPLOYEE_PERMISSION_FIELDS = [
  ...PORTAL_NAV_ITEMS.filter((item) => !item.adminOnly && item.permissionKey).map((item) => ({
    key: item.permissionKey,
    label: item.label,
    pageKey: item.key,
    defaultAllowed: item.defaultAllowed,
  })),
  ...EXTRA_PERMISSION_FIELDS,
];

export const DEFAULT_EMPLOYEE_PERMISSIONS = EMPLOYEE_PERMISSION_FIELDS.reduce(
  (acc, field) => {
    acc[field.key] = field.defaultAllowed;
    return acc;
  },
  {}
);
