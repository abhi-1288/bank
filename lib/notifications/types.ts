export type LiveNotificationCategory = "APPROVAL" | "KYC" | "SERVICE_REQUEST" | "SYSTEM";
export type LiveNotificationSeverity = "info" | "warning" | "danger" | "success";

export interface LiveNotification {
  id: string;
  title: string;
  body: string;
  category: LiveNotificationCategory;
  href: string;
  severity: LiveNotificationSeverity;
  createdAt: string;
}

export interface LiveNotificationView extends LiveNotification {
  read: boolean;
}

export interface LiveNotificationCounts {
  approvals: number;
  kyc: number;
  serviceRequests: number;
  notifications: number;
}

export interface LiveNotificationSnapshot {
  counts: {
    approvals: number;
    kyc: number;
    serviceRequests: number;
  };
  notifications: LiveNotification[];
  generatedAt: string;
}
