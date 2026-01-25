-- Allow professors to delete enrollments for their courses
CREATE POLICY "Professors can delete enrollments for their courses" 
ON public.course_enrollments 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM courses 
  WHERE courses.id = course_enrollments.course_id 
  AND courses.professor_id = auth.uid()
));