"use client";

import React from "react";
import { Chip } from "@mui/material";
import { CheckCircle2 } from "lucide-react";

export function VerificationBadge({ status }: { status: string }) {
  if (status === "Verified") {
    return (
      <Chip
        size="small"
        color="primary"
        variant="outlined"
        icon={<CheckCircle2 size={14} />}
        label="Verified"
      />
    );
  }
  return null;
}
