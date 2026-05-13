import { useEffect, useState } from "react";

export interface AuthData {
  email: string;
  password: string;
  captchaCode: string;
  fullName: string;
  dob: string;
  gender: string;
  nationality: string;
  householdCount: number;
  passportNumber: string;
  passportIssueDate: string;
  passportExpiryDate: string;
  passportPhoto: string;
  webcamPhoto: string;
  username: string;
  profilePassword: string;
  confirmPassword: string;
  termsAccepted: boolean;
  otpVerified: boolean;
  videoVerified: boolean;
  videoThumbnail: string;
}

const STORAGE_KEY = "auth_data_v1";

const defaultData: AuthData = {
  email: "",
  password: "",
  captchaCode: "",
  fullName: "",
  dob: "",
  gender: "",
  nationality: "",
  householdCount: 1,
  passportNumber: "",
  passportIssueDate: "",
  passportExpiryDate: "",
  passportPhoto: "",
  webcamPhoto: "",
  username: "",
  profilePassword: "",
  confirmPassword: "",
  termsAccepted: false,
  otpVerified: false,
  videoVerified: false,
  videoThumbnail: "",
};

export function getAuthData(): AuthData {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return { ...defaultData, ...JSON.parse(stored) };
    }
  } catch {
    // ignore parse errors
  }
  return { ...defaultData };
}

export function setAuthData(data: Partial<AuthData>): void {
  const current = getAuthData();
  const updated = { ...current, ...data };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

export function clearAuthData(): void {
  localStorage.removeItem(STORAGE_KEY);
}

// Log system
export interface LogEntry {
  id: string;
  timestamp: string;
  email: string;
  username: string;
  fullName: string;
  nationality: string;
  passportNumber: string;
  householdCount: number;
  profilePhoto: string;
  otpVerified: boolean;
}

const LOGS_KEY = "auth_logs_v1";

export function getLogs(): LogEntry[] {
  try {
    const stored = localStorage.getItem(LOGS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export function addLog(entry: LogEntry): void {
  const logs = getLogs();
  logs.unshift(entry);
  localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}

export function clearLogs(): void {
  localStorage.removeItem(LOGS_KEY);
}

export function exportLogsCSV(): string {
  const logs = getLogs();
  const headers = ["#", "Timestamp", "Email", "Username", "Full Name", "Nationality", "Passport Number", "Household Count", "OTP Verified"];
  const rows = logs.map((log, idx) => [
    idx + 1,
    log.timestamp,
    log.email,
    log.username,
    log.fullName,
    log.nationality,
    log.passportNumber,
    log.householdCount,
    log.otpVerified ? "Yes" : "No",
  ]);
  const csv = [headers.join(","), ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\n");
  return csv;
}

export function downloadCSV(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function useAuthStore() {
  const [auth, setAuth] = useState<AuthData>(getAuthData());

  useEffect(() => {
    const handleStorage = () => setAuth(getAuthData());
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const update = (data: Partial<AuthData>) => {
    setAuthData(data);
    setAuth(getAuthData());
  };

  const reset = () => {
    clearAuthData();
    setAuth({ ...defaultData });
  };

  return { auth, update, reset };
}