-- Migration: Add true/false question type
-- Date: 2026-02-25
-- Description: Extend question_type enum to support true/false questions

-- Add 'true_false' as a new value to the question_type enum
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'true_false';

-- Note: The true_false questions will still use the answers table,
-- but will have exactly 2 answers: one for "Vrai" (true) and one for "Faux" (false)
