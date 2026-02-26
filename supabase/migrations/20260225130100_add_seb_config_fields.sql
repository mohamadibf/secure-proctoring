-- Migration: Add SEB configuration fields to assignments
-- Date: 2026-02-25
-- Description: Add columns to store SEB Browser Exam Key and Config Key salt

ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS seb_config_key_salt TEXT,
  ADD COLUMN IF NOT EXISTS seb_browser_exam_key TEXT,
  ADD COLUMN IF NOT EXISTS seb_config_generated_at TIMESTAMPTZ;

-- Create index for faster SEB key lookups
CREATE INDEX IF NOT EXISTS idx_assignments_seb_browser_exam_key 
  ON public.assignments(seb_browser_exam_key);

COMMENT ON COLUMN public.assignments.seb_config_key_salt IS 'Salt used to generate the SEB Config Key for this exam';
COMMENT ON COLUMN public.assignments.seb_browser_exam_key IS 'Browser Exam Key (BEK) generated for SEB validation';
COMMENT ON COLUMN public.assignments.seb_config_generated_at IS 'Timestamp when the SEB configuration was last generated';
