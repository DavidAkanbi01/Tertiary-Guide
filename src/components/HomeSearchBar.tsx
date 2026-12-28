"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Box,
  Paper,
  InputBase,
  InputAdornment,
  Button,
  List,
  ListItemButton,
  ListItemText,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { Search, ArrowRight } from "lucide-react";
import { useShortlist } from "./ShortlistContext";

interface Suggestion {
  id: number;
  name: string;
  slug: string;
  faculty_name: string;
  institution_count: number;
}

export function HomeSearchBar({
  popularCourses,
}: {
  popularCourses: Array<{ name: string; slug: string }>;
}) {
  const router = useRouter();
  const { recordRecentSearch } = useShortlist();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/courses?q=${encodeURIComponent(q)}&limit=6`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.items || []);
          setOpen(true);
        }
      } catch {
        // Ignore transient search errors
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    const href = trimmed ? `/courses?q=${encodeURIComponent(trimmed)}` : "/courses";
    if (trimmed) {
      recordRecentSearch({ label: `Course search: ${trimmed}`, href });
    }
    setOpen(false);
    router.push(href);
  }

  return (
    <Box ref={containerRef} sx={{ position: "relative" }}>
      <Paper
        component="form"
        variant="outlined"
        onSubmit={handleSubmit}
        sx={{
          p: 0.75,
          borderRadius: 3.5,
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "stretch", sm: "center" },
          gap: 1,
          bgcolor: "background.paper",
        }}
      >
        <InputBase
          value={query}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a course, e.g. Computer Science, Law, Nursing..."
          inputProps={{ "aria-label": "Search for a course" }}
          startAdornment={
            <InputAdornment position="start" sx={{ pl: 1 }}>
              <Search size={18} />
            </InputAdornment>
          }
          sx={{
            flex: 1,
            minHeight: 44,
            fontSize: { xs: "0.875rem", sm: "0.95rem" },
            color: "text.primary",
          }}
        />
        <Button type="submit" variant="contained" color="primary" size="large" sx={{ px: 3 }}>
          Search
        </Button>
      </Paper>

      {open && suggestions.length > 0 && (
        <Paper
          elevation={8}
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            mt: 1,
            zIndex: 30,
            borderRadius: 3,
            overflow: "hidden",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <List disablePadding>
            {suggestions.map((s, idx) => (
              <ListItemButton
                key={s.id}
                component={Link}
                href={`/courses/${s.slug}`}
                divider={idx < suggestions.length - 1}
                onClick={() => {
                  setOpen(false);
                  recordRecentSearch({ label: s.name, href: `/courses/${s.slug}` });
                }}
                sx={{ gap: 2, py: 1.25 }}
              >
                <ListItemText
                  primary={s.name}
                  secondary={s.faculty_name}
                  primaryTypographyProps={{ fontWeight: 700, fontSize: "0.875rem" }}
                  secondaryTypographyProps={{ fontSize: "0.75rem" }}
                />
                <Chip
                  size="small"
                  color="primary"
                  variant="outlined"
                  label={`${s.institution_count} schools`}
                  icon={<ArrowRight size={13} />}
                  sx={{ flexShrink: 0 }}
                />
              </ListItemButton>
            ))}
          </List>
        </Paper>
      )}

      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ mt: 1.75, flexWrap: "wrap", alignItems: "center" }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
          Popular:
        </Typography>
        {popularCourses.slice(0, 4).map((c) => (
          <Chip
            key={c.slug}
            component={Link}
            href={`/courses/${c.slug}`}
            label={c.name}
            clickable
            size="small"
            variant="outlined"
            sx={{ bgcolor: "background.paper", fontWeight: 600 }}
          />
        ))}
      </Stack>
    </Box>
  );
}
