-- Add require_seb field to assignments table
-- This field indicates whether the exam must be accessed through Safe Exam Browser

ALTER TABLE assignments 
ADD COLUMN IF NOT EXISTS require_seb BOOLEAN DEFAULT false;

-- Add comment for documentation
COMMENT ON COLUMN assignments.require_seb IS 'Whether this exam requires Safe Exam Browser access';

-- Add tab_switch_count to submissions table for tracking violations
ALTER TABLE submissions 
ADD COLUMN IF NOT EXISTS tab_switch_count INTEGER DEFAULT 0;

COMMENT ON COLUMN submissions.tab_switch_count IS 'Number of times student switched tabs during exam';
