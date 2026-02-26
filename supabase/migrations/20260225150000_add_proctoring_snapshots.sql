-- Create table for storing periodic webcam snapshots during exams
-- This allows real-time supervision by professors

CREATE TABLE IF NOT EXISTS proctoring_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  snapshot_data TEXT NOT NULL, -- base64 encoded image
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  face_detected BOOLEAN DEFAULT FALSE,
  face_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for faster queries
CREATE INDEX idx_proctoring_snapshots_submission ON proctoring_snapshots(submission_id, captured_at DESC);
CREATE INDEX idx_proctoring_snapshots_captured_at ON proctoring_snapshots(captured_at DESC);

-- RLS Policies
ALTER TABLE proctoring_snapshots ENABLE ROW LEVEL SECURITY;

-- Students can create snapshots for their own submissions
CREATE POLICY "Students can create their own snapshots" ON proctoring_snapshots
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM submissions
      WHERE submissions.id = proctoring_snapshots.submission_id
      AND submissions.student_id = auth.uid()
    )
  );

-- Professors can view snapshots for their assignments
CREATE POLICY "Professors can view snapshots for their exams" ON proctoring_snapshots
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM submissions
      JOIN assignments ON assignments.id = submissions.assignment_id
      WHERE submissions.id = proctoring_snapshots.submission_id
      AND assignments.professor_id = auth.uid()
    )
  );

-- Add comment
COMMENT ON TABLE proctoring_snapshots IS 'Stores periodic webcam snapshots during exams for supervision';
COMMENT ON COLUMN proctoring_snapshots.snapshot_data IS 'Base64 encoded image data (JPEG format)';
