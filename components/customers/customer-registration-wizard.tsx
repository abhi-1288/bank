"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  Image as ImageIcon,
  PenTool,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import TextField from "@mui/material/TextField";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatINR } from "@/lib/format";
import type { AssignedBranchMeta, BranchOption } from "@/components/customers/types";

const STEPS = [
  "Identity & Type",
  "Contact & Address",
  "PAN, KYC & Media",
  "Nominee & Access",
  "Review & Submit",
] as const;

interface PendingDoc {
  documentType: string;
  documentRef: string;
  file: File;
}

interface RegistrationSuccess {
  customerId: string;
  customerNo: string;
  signatureSerialNo: string;
  fullName: string;
  email: string;
  kycStatus: string;
  approvalId: string | null;
  uploadedDocs: number;
  uploadErrors: string[];
}

interface CustomerDraftPayload {
  step: number;
  customerType: "INDIVIDUAL" | "BUSINESS" | "JOINT" | "MINOR";
  fullName: string;
  dob: string;
  gender: string;
  nationality: string;
  category: string;
  occupation: string;
  annualIncomeRupees: string;
  mobile: string;
  email: string;
  residentialAddress: string;
  sameAsResidential: boolean;
  permanentAddress: string;
  city: string;
  district: string;
  stateName: string;
  pinCode: string;
  pan: string;
  riskClass: "LOW" | "MEDIUM" | "HIGH";
  kycDocType: string;
  kycDocRef: string;
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string;
  nomineeAddress: string;
  submitKycApproval: boolean;
  savedAt: string;
  attachedFileNames?: string[];
}

export function CustomerRegistrationWizard({
  mode = "BRANCH",
  onCreated,
}: {
  mode?: "BRANCH" | "BANK_ADMIN";
  onCreated?: (customer: RegistrationSuccess) => void;
}) {
  const draftStorageKey = `bank_customer_registration_draft_${mode.toLowerCase()}`;

  const [step, setStep] = useState(0);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [assignedBranch, setAssignedBranch] = useState<AssignedBranchMeta | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);

  // Step 1 — Identity & Type
  const [customerType, setCustomerType] = useState<"INDIVIDUAL" | "BUSINESS" | "JOINT" | "MINOR">("INDIVIDUAL");
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("Prefer not to say");
  const [nationality, setNationality] = useState("Indian");
  const [category, setCategory] = useState("General");
  const [occupation, setOccupation] = useState("");
  const [annualIncomeRupees, setAnnualIncomeRupees] = useState("0");
  const [branchId, setBranchId] = useState("");

  // Step 2 — Contact & Address
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [residentialAddress, setResidentialAddress] = useState("");
  const [sameAsResidential, setSameAsResidential] = useState(true);
  const [permanentAddress, setPermanentAddress] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [pinCode, setPinCode] = useState("");

  // Step 3 — PAN, KYC & Media
  const [pan, setPan] = useState("");
  const [riskClass, setRiskClass] = useState<"LOW" | "MEDIUM" | "HIGH">("LOW");
  const [kycDocType, setKycDocType] = useState("AADHAAR_MASKED");
  const [kycDocRef, setKycDocRef] = useState("");
  const [kycFile, setKycFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);

  // Step 4 — Nominee & Credentials (passwords are NEVER persisted in drafts)
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeRelation, setNomineeRelation] = useState("");
  const [nomineeDob, setNomineeDob] = useState("");
  const [nomineeAddress, setNomineeAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitKycApproval, setSubmitKycApproval] = useState(true);

  // Draft state
  const [savedDraftOffer, setSavedDraftOffer] = useState<CustomerDraftPayload | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [resumedFileReminder, setResumedFileReminder] = useState<string[]>([]);

  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<RegistrationSuccess | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ assignedBranch: AssignedBranchMeta | null; branches: BranchOption[] }>("/api/v1/branch/products")
      .then((res) => {
        if (!active) return;
        setAssignedBranch(res.assignedBranch);
        setBranches(res.branches ?? []);
        if (res.assignedBranch) {
          setBranchId(res.assignedBranch.branchId);
        } else if (res.branches?.[0]) {
          setBranchId(res.branches[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setMetaError(err instanceof Error ? err.message : "Unable to load branch metadata.");
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Detect any existing saved draft without mutating form or deleting it
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(draftStorageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as CustomerDraftPayload;
        if (parsed && typeof parsed === "object" && typeof parsed.savedAt === "string") {
          setSavedDraftOffer(parsed);
        }
      } catch {
        // Ignore corrupted or blocked storage
      }
    });
    return () => {
      active = false;
    };
  }, [draftStorageKey]);

  const applyDraft = (draft: CustomerDraftPayload) => {
    setStep(Math.max(0, Math.min(STEPS.length - 1, Number(draft.step) || 0)));
    setCustomerType(draft.customerType ?? "INDIVIDUAL");
    setFullName(draft.fullName ?? "");
    setDob(draft.dob ?? "");
    setGender(draft.gender ?? "Prefer not to say");
    setNationality(draft.nationality ?? "Indian");
    setCategory(draft.category ?? "General");
    setOccupation(draft.occupation ?? "");
    setAnnualIncomeRupees(draft.annualIncomeRupees ?? "0");
    setMobile(draft.mobile ?? "");
    setEmail(draft.email ?? "");
    setResidentialAddress(draft.residentialAddress ?? "");
    setSameAsResidential(draft.sameAsResidential ?? true);
    setPermanentAddress(draft.permanentAddress ?? "");
    setCity(draft.city ?? "");
    setDistrict(draft.district ?? "");
    setStateName(draft.stateName ?? "");
    setPinCode(draft.pinCode ?? "");
    setPan(draft.pan ?? "");
    setRiskClass(draft.riskClass ?? "LOW");
    setKycDocType(draft.kycDocType ?? "AADHAAR_MASKED");
    setKycDocRef(draft.kycDocRef ?? "");
    setNomineeName(draft.nomineeName ?? "");
    setNomineeRelation(draft.nomineeRelation ?? "");
    setNomineeDob(draft.nomineeDob ?? "");
    setNomineeAddress(draft.nomineeAddress ?? "");
    setSubmitKycApproval(draft.submitKycApproval ?? true);
    setResumedFileReminder(draft.attachedFileNames ?? []);
    setSavedDraftOffer(null);
    setStepError(null);
    setDraftNotice(
      `Draft resumed from ${formatDateTime(draft.savedAt)}. For security, please re-enter the temporary password${
        draft.attachedFileNames?.length ? " and re-attach documents" : ""
      }.`,
    );
  };

  const clearDraftStorage = () => {
    try {
      window.localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore blocked storage
    }
  };

  const discardDraft = () => {
    clearDraftStorage();
    setSavedDraftOffer(null);
    setResumedFileReminder([]);
    setDraftNotice("Saved draft discarded.");
  };

  const saveDraft = () => {
    const attachedFileNames = [kycFile?.name, photoFile?.name, signatureFile?.name].filter(
      (n): n is string => Boolean(n),
    );
    const payload: CustomerDraftPayload = {
      step,
      customerType,
      fullName: fullName.trim(),
      dob,
      gender,
      nationality,
      category,
      occupation,
      annualIncomeRupees,
      mobile,
      email,
      residentialAddress,
      sameAsResidential,
      permanentAddress,
      city,
      district,
      stateName,
      pinCode,
      pan: pan.trim().toUpperCase(),
      riskClass,
      kycDocType,
      kycDocRef,
      nomineeName,
      nomineeRelation,
      nomineeDob,
      nomineeAddress,
      submitKycApproval,
      savedAt: new Date().toISOString(),
      attachedFileNames,
    };
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(payload));
      setSavedDraftOffer(null);
      setDraftNotice(
        `Draft saved locally at ${formatDateTime(payload.savedAt)}. Passwords and file uploads are excluded for security.`,
      );
    } catch {
      setStepError("Unable to save draft in browser storage.");
    }
  };

  const resetForm = () => {
    setResult(null);
    setStep(0);
    setCustomerType("INDIVIDUAL");
    setFullName("");
    setDob("");
    setGender("Prefer not to say");
    setNationality("Indian");
    setCategory("General");
    setOccupation("");
    setAnnualIncomeRupees("0");
    setMobile("");
    setEmail("");
    setResidentialAddress("");
    setSameAsResidential(true);
    setPermanentAddress("");
    setCity("");
    setDistrict("");
    setStateName("");
    setPinCode("");
    setPan("");
    setRiskClass("LOW");
    setKycDocType("AADHAAR_MASKED");
    setKycDocRef("");
    setKycFile(null);
    setPhotoFile(null);
    setSignatureFile(null);
    setNomineeName("");
    setNomineeRelation("");
    setNomineeDob("");
    setNomineeAddress("");
    setPassword("");
    setConfirmPassword("");
    setDraftNotice(null);
    setResumedFileReminder([]);
  };

  const validateCurrentStep = (): boolean => {
    setStepError(null);
    if (step === 0) {
      if (fullName.trim().length < 2) {
        setStepError("Please enter the customer's full legal name.");
        return false;
      }
      if (mode === "BRANCH" && !assignedBranch) {
        setStepError("Your employee account has no assigned branch. Contact Bank Admin before registering customers.");
        return false;
      }
      if (dob && Number.isNaN(Date.parse(`${dob}T00:00:00Z`))) {
        setStepError("Please enter a valid date of birth.");
        return false;
      }
    } else if (step === 1) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setStepError("Please enter a valid email address.");
        return false;
      }
      const digits = mobile.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) {
        setStepError("Please enter a valid 10–15 digit mobile number.");
        return false;
      }
      if (residentialAddress.trim().length < 4) {
        setStepError("Please enter the residential address.");
        return false;
      }
    } else if (step === 2) {
      if (pan.trim() && !/^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(pan.trim())) {
        setStepError("PAN must be 10 characters in format ABCDE1234F.");
        return false;
      }
    } else if (step === 3) {
      if (password.length < 10) {
        setStepError("Temporary login password must be at least 10 characters.");
        return false;
      }
      if (password !== confirmPassword) {
        setStepError("Temporary password and confirmation do not match.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async () => {
    if (!validateCurrentStep()) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim(),
        customerType,
        password,
        dob: dob || undefined,
        gender: gender || undefined,
        nationality: nationality.trim() || "Indian",
        category: category.trim() || "General",
        occupation: occupation.trim() || undefined,
        annualIncomeRupees: Number(annualIncomeRupees) || 0,
        residentialAddress: residentialAddress.trim(),
        permanentAddress: sameAsResidential ? residentialAddress.trim() : permanentAddress.trim() || undefined,
        city: city.trim() || undefined,
        district: district.trim() || undefined,
        state: stateName.trim() || undefined,
        pinCode: pinCode.trim() || undefined,
        pan: pan.trim().toUpperCase() || undefined,
        riskClass,
        nomineeName: nomineeName.trim() || undefined,
        nomineeRelation: nomineeRelation.trim() || undefined,
        nomineeDob: nomineeDob || undefined,
        nomineeAddress: nomineeAddress.trim() || undefined,
        submitKycApproval,
      };
      if (mode === "BANK_ADMIN" && branchId) {
        payload.branchId = branchId;
      }

      const res = await apiFetch<{
        customer: {
          customerId: string;
          customerNo: string;
          signatureSerialNo: string;
          fullName: string;
          email: string;
          kycStatus: string;
          approvalId: string | null;
        };
      }>("/api/branch/customers", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const pendingDocs: PendingDoc[] = [];
      if (kycFile) pendingDocs.push({ documentType: kycDocType, documentRef: kycDocRef, file: kycFile });
      if (photoFile) pendingDocs.push({ documentType: "CUSTOMER_PHOTO", documentRef: "", file: photoFile });
      if (signatureFile) {
        pendingDocs.push({
          documentType: "SIGNATURE_PHOTO",
          documentRef: res.customer.signatureSerialNo,
          file: signatureFile,
        });
      }

      let uploadedDocs = 0;
      const uploadErrors: string[] = [];
      for (const doc of pendingDocs) {
        const fd = new FormData();
        fd.append("documentType", doc.documentType);
        if (doc.documentRef) fd.append("documentRef", doc.documentRef);
        fd.append("file", doc.file);
        try {
          const uploadRes = await fetch(`/api/branch/customers/${res.customer.customerId}/documents`, {
            method: "POST",
            body: fd,
          });
          if (!uploadRes.ok) {
            const errBody = await uploadRes.json().catch(() => null);
            uploadErrors.push(`${doc.documentType}: ${errBody?.detail || `HTTP ${uploadRes.status}`}`);
          } else {
            uploadedDocs++;
          }
        } catch {
          uploadErrors.push(`${doc.documentType}: Network error during upload`);
        }
      }

      clearDraftStorage();
      const success: RegistrationSuccess = {
        ...res.customer,
        uploadedDocs,
        uploadErrors,
      };
      setResult(success);
      onCreated?.(success);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to register customer in PostgreSQL.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <Card>
        <CardBody>
          <div className="mx-auto max-w-2xl space-y-6 py-4">
            <div className="flex items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-ink">Customer registered</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Saved once in banking records with automatic CIF, signature serial, and maker-checker KYC tracking.
                </p>
              </div>
            </div>

            <div className="grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-y-0">
              <SummaryItem label="Customer ID (CIF)" value={result.customerNo} mono />
              <SummaryItem label="Signature Serial No" value={result.signatureSerialNo} mono />
              <SummaryItem label="Full Name" value={result.fullName} />
              <SummaryItem label="KYC Status" value={<StatusBadge status={result.kycStatus} />} />
              <SummaryItem label="Private Documents" value={`${result.uploadedDocs} uploaded`} />
              <SummaryItem label="Approval Reference" value={result.approvalId ? result.approvalId.slice(0, 12) : "Not submitted"} mono />
            </div>

            {result.uploadErrors.length > 0 ? (
              <MuiAlert severity="warning" sx={{ borderRadius: 2 }}>
                Customer was saved, but some document uploads failed: {result.uploadErrors.join(" · ")}. You can re-upload them in Customer 360.
              </MuiAlert>
            ) : null}

            <p className="text-xs text-muted">
              Next step: an authorized checker (Branch Manager or Head Office Compliance) must approve KYC verification before a bank account can be opened. Opening a new account requires a minimum deposit of <strong className="font-mono tabular text-ink">₹500.00 (INR)</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/branch/customers/${result.customerId}`}
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-brand px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95"
              >
                <ShieldCheck className="size-4" /> Open Customer 360
              </Link>
              <Link
                href="/branch/approvals"
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface2"
              >
                View Approvals
              </Link>
              <MuiButton variant="outlined" onClick={resetForm}>
                Register another customer
              </MuiButton>
            </div>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Register new customer"
        subtitle="Multi-step onboarding in Indian Rupees (INR) with draft saving, automatic CIF, and maker-checker KYC"
        action={
          assignedBranch ? (
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Building2 className="size-3.5 text-brand" />
              <span className="font-semibold text-ink">{assignedBranch.branchCode}</span>
              <span aria-hidden>·</span>
              <span>{assignedBranch.name}</span>
              <span aria-hidden>·</span>
              <span className="font-mono">{assignedBranch.ifsc}</span>
            </div>
          ) : null
        }
      />
      <CardBody>
        {loadingMeta ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted">
            <CircularProgress size={20} /> Loading branch configuration…
          </div>
        ) : metaError ? (
          <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{metaError}</MuiAlert>
        ) : mode === "BRANCH" && !assignedBranch ? (
          <MuiAlert severity="error" sx={{ borderRadius: 2 }}>
            Your employee account is not assigned to any branch. Contact your Bank Administrator before registering customers.
          </MuiAlert>
        ) : (
          <div className="space-y-6">
            {savedDraftOffer ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface2/60 px-4 py-3">
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-ink">
                    Saved draft available
                    {savedDraftOffer.fullName ? ` · ${savedDraftOffer.fullName}` : ""}
                  </p>
                  <p className="text-muted">
                    Saved {formatDateTime(savedDraftOffer.savedAt)} · Step {savedDraftOffer.step + 1} of {STEPS.length} (passwords excluded)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <MuiButton size="small" variant="outlined" color="inherit" startIcon={<Trash2 className="size-3.5" />} onClick={discardDraft}>
                    Discard
                  </MuiButton>
                  <MuiButton size="small" variant="contained" onClick={() => applyDraft(savedDraftOffer)}>
                    Resume draft
                  </MuiButton>
                </div>
              </div>
            ) : null}

            {draftNotice ? (
              <MuiAlert severity="info" onClose={() => setDraftNotice(null)} sx={{ borderRadius: 2, fontSize: 12 }}>
                {draftNotice}
              </MuiAlert>
            ) : null}

            {resumedFileReminder.length > 0 ? (
              <MuiAlert severity="warning" onClose={() => setResumedFileReminder([])} sx={{ borderRadius: 2, fontSize: 12 }}>
                Previously selected file(s) from draft need to be re-attached in Step 3: {resumedFileReminder.join(", ")}.
              </MuiAlert>
            ) : null}

            <div className="overflow-x-auto pb-1">
              <Stepper activeStep={step} alternativeLabel sx={{ minWidth: 540 }}>
                {STEPS.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </div>

            {stepError ? <MuiAlert severity="warning" sx={{ borderRadius: 2 }}>{stepError}</MuiAlert> : null}
            {submitError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{submitError}</MuiAlert> : null}

            <div className="border-t border-line/70 pt-5">
              {step === 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <TextField
                    select
                    label="Customer type"
                    value={customerType}
                    onChange={(e) => setCustomerType(e.target.value as typeof customerType)}
                  >
                    <MenuItem value="INDIVIDUAL">Individual</MenuItem>
                    <MenuItem value="BUSINESS">Business</MenuItem>
                    <MenuItem value="JOINT">Joint</MenuItem>
                    <MenuItem value="MINOR">Minor</MenuItem>
                  </TextField>

                  <TextField
                    required
                    label="Full legal name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Kulkarni"
                  />

                  <TextField
                    label="Date of birth"
                    type="date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                  />

                  <TextField select label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                    <MenuItem value="Male">Male</MenuItem>
                    <MenuItem value="Female">Female</MenuItem>
                    <MenuItem value="Non-binary">Non-binary</MenuItem>
                    <MenuItem value="Prefer not to say">Prefer not to say</MenuItem>
                  </TextField>

                  <TextField label="Nationality" value={nationality} onChange={(e) => setNationality(e.target.value)} />

                  <TextField select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <MenuItem value="General">General</MenuItem>
                    <MenuItem value="Senior Citizen">Senior Citizen</MenuItem>
                    <MenuItem value="Staff">Staff</MenuItem>
                    <MenuItem value="NRI">NRI</MenuItem>
                    <MenuItem value="Minor">Minor</MenuItem>
                  </TextField>

                  <TextField
                    label="Occupation"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="e.g. Salaried Engineer"
                  />

                  <TextField
                    label="Annual income"
                    type="number"
                    value={annualIncomeRupees}
                    onChange={(e) => setAnnualIncomeRupees(e.target.value)}
                    helperText="Optional · reported in Indian Rupees (INR)"
                    slotProps={{
                      htmlInput: { min: 0, step: "1000", className: "tabular" },
                      input: {
                        startAdornment: <InputAdornment position="start">₹</InputAdornment>,
                        endAdornment: <InputAdornment position="end">INR</InputAdornment>,
                      },
                    }}
                  />

                  {mode === "BRANCH" ? (
                    <TextField
                      label="Home branch (assigned)"
                      value={assignedBranch ? `${assignedBranch.branchCode} · ${assignedBranch.name}` : ""}
                      disabled
                      helperText={`IFSC ${assignedBranch?.ifsc ?? "—"} · locked to your employee record`}
                    />
                  ) : (
                    <TextField select label="Home branch" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                      {branches.map((b) => (
                        <MenuItem key={b.id} value={b.id}>
                          {b.branchCode} · {b.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                </div>
              ) : null}

              {step === 1 ? (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      required
                      label="Mobile number"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="9876543210"
                      slotProps={{ htmlInput: { inputMode: "tel" } }}
                    />
                    <TextField
                      required
                      type="email"
                      label="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="customer@example.com"
                    />
                  </div>
                  <TextField
                    required
                    fullWidth
                    multiline
                    rows={2}
                    label="Residential address"
                    value={residentialAddress}
                    onChange={(e) => setResidentialAddress(e.target.value)}
                    placeholder="Flat / House No, Street, Locality"
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={sameAsResidential}
                        onChange={(e) => setSameAsResidential(e.target.checked)}
                      />
                    }
                    label="Permanent address is the same as residential address"
                  />
                  {!sameAsResidential ? (
                    <TextField
                      fullWidth
                      multiline
                      rows={2}
                      label="Permanent address"
                      value={permanentAddress}
                      onChange={(e) => setPermanentAddress(e.target.value)}
                    />
                  ) : null}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <TextField label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                    <TextField label="District" value={district} onChange={(e) => setDistrict(e.target.value)} />
                    <TextField label="State" value={stateName} onChange={(e) => setStateName(e.target.value)} />
                    <TextField label="PIN code" value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <TextField
                      label="PAN number"
                      value={pan}
                      onChange={(e) => setPan(e.target.value.toUpperCase())}
                      placeholder="ABCDE1234F"
                      helperText="Masked & hashed per bank for duplicate checks"
                      slotProps={{ htmlInput: { maxLength: 10, className: "font-mono" } }}
                    />
                    <TextField
                      select
                      label="Risk classification"
                      value={riskClass}
                      onChange={(e) => setRiskClass(e.target.value as typeof riskClass)}
                    >
                      <MenuItem value="LOW">Low risk</MenuItem>
                      <MenuItem value="MEDIUM">Medium risk</MenuItem>
                      <MenuItem value="HIGH">High risk</MenuItem>
                    </TextField>
                    <TextField
                      select
                      label="Primary KYC document type"
                      value={kycDocType}
                      onChange={(e) => setKycDocType(e.target.value)}
                    >
                      <MenuItem value="AADHAAR_MASKED">Masked Aadhaar</MenuItem>
                      <MenuItem value="PAN_CARD">PAN Card</MenuItem>
                      <MenuItem value="PASSPORT">Passport</MenuItem>
                      <MenuItem value="VOTER_ID">Voter ID</MenuItem>
                      <MenuItem value="DRIVING_LICENSE">Driving License</MenuItem>
                      <MenuItem value="ADDRESS_PROOF">Address Proof</MenuItem>
                    </TextField>
                  </div>

                  <TextField
                    fullWidth
                    label="Document reference number (masked on save)"
                    value={kycDocRef}
                    onChange={(e) => setKycDocRef(e.target.value)}
                    placeholder="Optional masked reference e.g. XXXX-XXXX-1234"
                  />

                  <div className="grid gap-4 md:grid-cols-3">
                    <UploadBox
                      icon={<FileUp className="size-5 text-brand" />}
                      title="KYC Document"
                      hint="PDF, JPEG, PNG or WebP (max 5 MB)"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      file={kycFile}
                      onSelect={setKycFile}
                    />
                    <UploadBox
                      icon={<ImageIcon className="size-5 text-brand" />}
                      title="Customer Photograph"
                      hint="JPEG, PNG or WebP (max 5 MB)"
                      accept="image/jpeg,image/png,image/webp"
                      file={photoFile}
                      onSelect={setPhotoFile}
                    />
                    <UploadBox
                      icon={<PenTool className="size-5 text-brand" />}
                      title="Signature Specimen"
                      hint="Linked to generated signature serial"
                      accept="image/jpeg,image/png,image/webp"
                      file={signatureFile}
                      onSelect={setSignatureFile}
                    />
                  </div>
                  <p className="text-xs text-muted">
                    Uploaded KYC documents, photographs, and signatures are validated and stored privately inside PostgreSQL under branch and tenant access checks.
                  </p>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <TextField
                      label="Nominee full name"
                      value={nomineeName}
                      onChange={(e) => setNomineeName(e.target.value)}
                    />
                    <TextField
                      label="Nominee relationship"
                      value={nomineeRelation}
                      onChange={(e) => setNomineeRelation(e.target.value)}
                      placeholder="e.g. Spouse, Father, Mother"
                    />
                    <TextField
                      label="Nominee date of birth"
                      type="date"
                      slotProps={{ inputLabel: { shrink: true } }}
                      value={nomineeDob}
                      onChange={(e) => setNomineeDob(e.target.value)}
                    />
                  </div>
                  <TextField
                    fullWidth
                    label="Nominee address"
                    value={nomineeAddress}
                    onChange={(e) => setNomineeAddress(e.target.value)}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      required
                      type={showPassword ? "text" : "password"}
                      label="Temporary customer login password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      helperText="Minimum 10 characters · never stored in browser drafts"
                      slotProps={{
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                type="button"
                                size="small"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                onClick={() => setShowPassword((v) => !v)}
                              >
                                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                    <TextField
                      required
                      type={showPassword ? "text" : "password"}
                      label="Confirm temporary password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={submitKycApproval}
                        onChange={(e) => setSubmitKycApproval(e.target.checked)}
                      />
                    }
                    label="Submit KYC verification request immediately for checker approval"
                  />
                </div>
              ) : null}

              {step === 4 ? (
                <div className="space-y-4">
                  <p className="text-xs text-muted">
                    Customer ID (CIF) and Signature Serial Number will be generated automatically upon submission. Default bank currency is <strong className="text-ink">Indian Rupees (₹ · INR)</strong>.
                  </p>
                  <div className="grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
                    <SummaryItem label="Customer Type" value={customerType} />
                    <SummaryItem label="Full Name" value={fullName || "—"} />
                    <SummaryItem label="Date of Birth" value={dob || "—"} />
                    <SummaryItem label="Mobile" value={mobile || "—"} mono />
                    <SummaryItem label="Email" value={email || "—"} />
                    <SummaryItem
                      label="Home Branch"
                      value={
                        assignedBranch
                          ? `${assignedBranch.branchCode} · ${assignedBranch.name}`
                          : branches.find((b) => b.id === branchId)?.name ?? "Default"
                      }
                    />
                    <SummaryItem label="Annual Income" value={formatINR(Math.round((Number(annualIncomeRupees) || 0) * 100))} mono />
                    <SummaryItem label="PAN (masked)" value={pan ? `XXXXX${pan.slice(5)}` : "Not provided"} mono />
                    <SummaryItem label="Risk Class" value={riskClass} />
                    <SummaryItem label="Nominee" value={nomineeName ? `${nomineeName} (${nomineeRelation || "—"})` : "Not provided"} />
                    <SummaryItem label="KYC Document" value={kycFile ? kycFile.name : "None attached"} />
                    <SummaryItem label="Photo & Signature" value={`${photoFile ? "Photo" : "No photo"} · ${signatureFile ? "Signature" : "No signature"}`} />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex items-center gap-2">
                <MuiButton
                  variant="outlined"
                  color="inherit"
                  disabled={step === 0 || submitting}
                  onClick={() => {
                    setStepError(null);
                    setStep((s) => Math.max(0, s - 1));
                  }}
                  startIcon={<ArrowLeft className="size-4" />}
                >
                  Back
                </MuiButton>
                <MuiButton
                  variant="outlined"
                  disabled={submitting}
                  onClick={saveDraft}
                  startIcon={<Save className="size-4" />}
                >
                  Save draft
                </MuiButton>
              </div>

              {step < STEPS.length - 1 ? (
                <MuiButton variant="contained" onClick={handleNext} endIcon={<ArrowRight className="size-4" />}>
                  Continue
                </MuiButton>
              ) : (
                <MuiButton
                  variant="contained"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <UserPlus className="size-4" />}
                >
                  {submitting ? "Registering…" : "Register & submit KYC"}
                </MuiButton>
              )}
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function UploadBox({
  icon,
  title,
  hint,
  accept,
  file,
  onSelect,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  accept: string;
  file: File | null;
  onSelect: (file: File | null) => void;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface2/35 p-5 text-center transition-colors duration-150 hover:border-brand hover:bg-brand/5">
      <input
        type="file"
        className="sr-only"
        accept={accept}
        onChange={(e) => onSelect(e.target.files?.[0] ?? null)}
      />
      <span className="mb-2.5 grid size-10 place-items-center rounded-xl bg-brand/10">{icon}</span>
      <span className="text-xs font-semibold text-ink">{title}</span>
      <span className="mt-1 text-[11px] text-muted">
        {file ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)` : hint}
      </span>
    </label>
  );
}

function SummaryItem({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="px-2 py-3 sm:border-b sm:border-line/70">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <div className={`mt-1 truncate text-sm font-semibold text-ink ${mono ? "font-mono tabular" : ""}`}>{value}</div>
    </div>
  );
}
