-- Add access_code column to courses for enrollment
ALTER TABLE public.courses 
ADD COLUMN access_code TEXT UNIQUE;

-- Create a function to generate unique access codes
CREATE OR REPLACE FUNCTION public.generate_access_code()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    new_code TEXT;
    code_exists BOOLEAN;
BEGIN
    LOOP
        -- Generate a 6-character alphanumeric code
        new_code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));
        
        -- Check if code already exists
        SELECT EXISTS(SELECT 1 FROM public.courses WHERE access_code = new_code) INTO code_exists;
        
        EXIT WHEN NOT code_exists;
    END LOOP;
    
    RETURN new_code;
END;
$$;

-- Create trigger to auto-generate access code on course creation
CREATE OR REPLACE FUNCTION public.set_course_access_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF NEW.access_code IS NULL THEN
        NEW.access_code := public.generate_access_code();
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_set_course_access_code
    BEFORE INSERT ON public.courses
    FOR EACH ROW
    EXECUTE FUNCTION public.set_course_access_code();

-- Create course_enrollments table
CREATE TABLE public.course_enrollments (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    student_id UUID NOT NULL,
    enrolled_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(course_id, student_id)
);

-- Enable RLS
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for course_enrollments
CREATE POLICY "Students can view their own enrollments"
ON public.course_enrollments
FOR SELECT
USING (auth.uid() = student_id);

CREATE POLICY "Students can enroll themselves"
ON public.course_enrollments
FOR INSERT
WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Students can unenroll themselves"
ON public.course_enrollments
FOR DELETE
USING (auth.uid() = student_id);

CREATE POLICY "Professors can view enrollments for their courses"
ON public.course_enrollments
FOR SELECT
USING (EXISTS (
    SELECT 1 FROM public.courses 
    WHERE courses.id = course_enrollments.course_id 
    AND courses.professor_id = auth.uid()
));

-- Update existing courses with access codes
UPDATE public.courses 
SET access_code = public.generate_access_code() 
WHERE access_code IS NULL;