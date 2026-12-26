export const SERVICE_REQUEST_CATEGORIES = [
  { value: "KYC_UPDATE", label: "KYC Update" },
  { value: "ADDRESS_CHANGE", label: "Address Change" },
  { value: "NOMINEE_UPDATE", label: "Nominee Update" },
  { value: "CHEQUE_BOOK", label: "Cheque Book" },
  { value: "CARD_REQUEST", label: "Card Request" },
  { value: "STATEMENT_REQUEST", label: "Statement Request" },
  { value: "PASSBOOK", label: "Passbook" },
  { value: "ACCOUNT_CLOSURE", label: "Account Closure" },
  { value: "GENERAL_INQUIRY", label: "General Inquiry" },
  { value: "OTHER", label: "Other / Any service" },
] as const;

export const SERVICE_REQUEST_STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "PENDING_VERIFICATION", label: "Pending verification" },
  { value: "VERIFIED", label: "Verified" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "APPROVED", label: "Approved" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
  { value: "REJECTED", label: "Rejected" },
] as const;
