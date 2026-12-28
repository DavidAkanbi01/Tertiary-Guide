-- Tertiary Guide Additive Migration: Course Summaries, Competitiveness & Rankings
-- Version: 002_rankings_and_summaries

ALTER TABLE courses ADD COLUMN duration_years TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN competitiveness_level TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN career_opportunities TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN overview_summary TEXT NOT NULL DEFAULT '';

ALTER TABLE institution_programmes ADD COLUMN course_rank INTEGER;
ALTER TABLE institution_programmes ADD COLUMN competitiveness_tier TEXT NOT NULL DEFAULT '';
ALTER TABLE institution_programmes ADD COLUMN ranking_note TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_prog_course_rank ON institution_programmes(course_id, course_rank);
