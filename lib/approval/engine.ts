import "server-only";
import type { PoolClient } from "pg";
import { withTenant } from "@/lib/db/pool";
import { IdentityCreateError } from "@/lib/identity/create";

export type ApprovalStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_VERIFICATION"
  | "PENDING_APPROVAL"
  | "RETURNED_FOR_CORRECTION"
  | "APPROVED"
  | "REJECTED"
  | "EXECUTED"
  | "CANCELLED";

export type ApprovalPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface ApprovalQuery {
  status?: ApprovalStatus;
  priority?: ApprovalPriority;
  role?: string;
  branchId?: string;
  productCode?: string;
  minAmount?: number;
  maxAmount?: number;
  makerId?: string;
  currentApproverId?: string;
}

export interface ApprovalRequest {
  approvalId: string;
  requestType: "CUSTOMER_ONBOARDING" | "ACCOUNT_OPENING" | "CASH_TRANSACTION" | "LOAN" | "CARD_ISSUANCE" | "CHEQUE_ISSUE" | "DEMAND_DRAFT" | "EMPLOYEE_TRANSFER" | "PROMOTION" | "PROFILE_CHANGE" | "FINANCIAL_REVERSAL";
  customerId?: string;
  accountId?: string;
  branchId: string;
  amount: number;
  makerId: string;
  makerName: string;
  requestedAt: string;
  details: Record<string, unknown>;
  requiredApprovers: string[];
  currentApproverIndex: number;
  status: ApprovalStatus;
  rejectionReason?: string;
  comments: Comment[];
}

export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  isInternal: boolean;
}

export interface ApprovalEngineConfig {
  approvalLimits: Record<string, number>; // role -> max amount without additional approval
  multiLevelApproval: boolean;
  defaultExpiryHours: number;
}

export class ApprovalEngine {
  constructor(private config: ApprovalEngineConfig) {}

  // Check if a maker can approve their own request
  canMakerApprove(request: ApprovalRequest): boolean {
    // A maker must not approve their own restricted request
    return request.makerId !== request.requiredApprovers[request.currentApproverIndex] || this.config.multiLevelApproval;
  }

  // Get the next approver in the chain
  getNextApprover(request: ApprovalRequest): string | undefined {
    if (request.currentApproverIndex + 1 >= request.requiredApprovers.length) {
      return undefined; // No more approvers
    }
    return request.requiredApprovers[request.currentApproverIndex + 1];
  }

  // Get the current approver
  getCurrentApprover(request: ApprovalRequest): string {
    return request.requiredApprovers[request.currentApproverIndex];
  }

  // Check if approval is complete
  isApprovalComplete(request: ApprovalRequest): boolean {
    return request.currentApproverIndex + 1 >= request.requiredApprovers.length;
  }

  // Validate amount against role-based limits
  validateAmount(request: ApprovalRequest): { valid: boolean; reason?: string } {
    const limit = this.config.approvalLimits[request.makerId];
    if (limit && request.amount > limit) {
      return { valid: false, reason: `Amount exceeds role-based limit of ₹${limit}` };
    }
    return { valid: true };
  }

  // Create a new approval request
  async createRequest(
    requestType: ApprovalRequest["requestType"],
    customerId: string,
    accountId: string | null,
    branchId: string,
    amount: number,
    makerId: string,
    makerName: string,
    details: Record<string, unknown>,
    requiredApprovers: string[]
  ): Promise<ApprovalRequest> {
    const approvalId = `appr-${new Date().getTime().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const now = new Date().toISOString();

    return {
      approvalId,
      requestType,
      customerId,
      accountId: accountId ?? undefined,
      branchId,
      amount,
      makerId,
      makerName,
      requestedAt: now,
      details,
      requiredApprovers,
      currentApproverIndex: 0,
      status: "SUBMITTED",
      comments: [],
    };
  }

  // Add a comment to an approval request
  addComment(request: ApprovalRequest, authorId: string, authorName: string, text: string, isInternal: boolean = false): ApprovalRequest {
    const comment: Comment = {
      id: `cmnt-${new Date().getTime().toString(36)}`,
      authorId,
      authorName,
      text,
      createdAt: new Date().toISOString(),
      isInternal,
    };

    return {
      ...request,
      comments: [...request.comments, comment],
    };
  }

  // Approve a request
  approveRequest(request: ApprovalRequest, approverId: string, approverName: string): ApprovalRequest {
    if (request.currentApproverIndex + 1 >= request.requiredApprovers.length) {
      // This was the last approver
      return {
        ...request,
        status: "APPROVED",
        rejectionReason: undefined,
      };
    }

    // Move to next approver
    return {
      ...request,
      currentApproverIndex: request.currentApproverIndex + 1,
      status: "PENDING_APPROVAL",
    };
  }

  // Reject a request
  rejectRequest(request: ApprovalRequest, approverId: string, approverName: string, reason: string): ApprovalRequest {
    return {
      ...request,
      status: "REJECTED",
      rejectionReason: reason,
    };
  }

  // Return for correction
  returnForCorrection(request: ApprovalRequest, reason: string): ApprovalRequest {
    return {
      ...request,
      status: "RETURNED_FOR_CORRECTION",
      rejectionReason: reason,
    };
  }

  // Execute (mark as executed)
  executeRequest(request: ApprovalRequest): ApprovalRequest {
    return {
      ...request,
      status: "EXECUTED",
    };
  }

  // Cancel a request
  cancelRequest(request: ApprovalRequest): ApprovalRequest {
    return {
      ...request,
      status: "CANCELLED",
    };
  }
}