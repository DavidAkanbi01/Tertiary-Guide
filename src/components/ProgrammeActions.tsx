"use client";

import React from "react";
import Link from "next/link";
import { Stack, Button } from "@mui/material";
import { Bookmark, BookmarkCheck, GitCompareArrows } from "lucide-react";
import { useShortlist } from "./ShortlistContext";
import { BRAND_NAVY, BRAND_BURGUNDY, BRAND_BURGUNDY_HOVER } from "@/lib/muiTheme";

interface Props {
  programmeId: number;
  course: { id: number; name: string; slug: string };
  institution: { id: number; name: string; slug: string; state: string; institution_type: string };
}

export function ProgrammeActions({ programmeId, institution }: Props) {
  const { isInstitutionSaved, toggleSavedInstitution, compareIds, toggleCompareId } =
    useShortlist();

  const saved = isInstitutionSaved(institution.id);
  const inCompare = compareIds.includes(programmeId);

  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
      <Button
        variant="contained"
        onClick={() => toggleSavedInstitution(institution)}
        startIcon={saved ? <BookmarkCheck size={16} color={BRAND_BURGUNDY} /> : <Bookmark size={16} />}
        sx={{
          bgcolor: "#FFFFFF",
          color: BRAND_NAVY,
          "&:hover": { bgcolor: "#E8EEF5" },
        }}
      >
        {saved ? "School saved" : "Save school"}
      </Button>

      <Button
        variant={inCompare ? "contained" : "outlined"}
        onClick={() => toggleCompareId(programmeId)}
        startIcon={<GitCompareArrows size={16} />}
        sx={
          inCompare
            ? {
                bgcolor: BRAND_BURGUNDY,
                color: "#FFFFFF",
                "&:hover": { bgcolor: BRAND_BURGUNDY_HOVER },
              }
            : {
                color: "#FFFFFF",
                borderColor: "rgba(255,255,255,0.45)",
                bgcolor: "rgba(255,255,255,0.08)",
                "&:hover": {
                  borderColor: "#FFFFFF",
                  bgcolor: "rgba(255,255,255,0.18)",
                },
              }
        }
      >
        {inCompare ? "Selected for compare" : "Add to compare"}
      </Button>

      {compareIds.length >= 2 && (
        <Button
          component={Link}
          href={`/compare?ids=${compareIds.join(",")}`}
          variant="contained"
          sx={{
            bgcolor: BRAND_BURGUNDY,
            color: "#FFFFFF",
            "&:hover": { bgcolor: BRAND_BURGUNDY_HOVER },
          }}
        >
          Compare ({compareIds.length}) →
        </Button>
      )}
    </Stack>
  );
}
