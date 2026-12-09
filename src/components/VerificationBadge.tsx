import React from "react";
import { CheckCircle2, FileText, AlertCircle, Clock } from "lucide-react";

export function VerificationBadge({ status }: { status: string }) {
  switch (status) {
    case "Verified":
      return (
        <span className="ap-badge-navy">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Verified
        </span>
      );
    case "Extracted":
      return (
        <span className="ap-badge-neutral">
          <FileText className="w-3.5 h-3.5" />
          Extracted from brochure
        </span>
      );
    case "Pending Review":
      return (
        <span className="ap-badge-burgundy">
          <Clock className="w-3.5 h-3.5" />
          Pending Review
        </span>
      );
    case "Needs Correction":
      return (
        <span className="ap-badge-burgundy">
          <AlertCircle className="w-3.5 h-3.5" />
          Needs Correction
        </span>
      );
    case "Outdated":
      return (
        <span className="ap-badge-burgundy">
          <AlertCircle className="w-3.5 h-3.5" />
          Outdated
        </span>
      );
    default:
      return <span className="ap-badge-neutral">{status}</span>;
  }
}
