import React from "react";
import { CheckCircle2 } from "lucide-react";

export function VerificationBadge({ status }: { status: string }) {
  if (status === "Verified") {
    return (
      <span className="ap-badge-navy text-xs">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Verified
      </span>
    );
  }
  return null;
}
