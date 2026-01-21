-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'professor', 'student');

-- Create question_type enum
CREATE TYPE public.question_type AS ENUM ('mcq', 'open');

-- Create submission_status enum
CREATE TYPE public.submission_status AS ENUM ('in_progress', 'submitted', 'graded');

-- Create profiles table
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    email TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    face_descriptor JSONB,
    face_registered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Create courses table
CREATE TABLE public.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    professor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create assignments (exams) table
CREATE TABLE public.assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
    professor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    start_date_time TIMESTAMPTZ NOT NULL,
    end_date_time TIMESTAMPTZ NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 60,
    require_webcam BOOLEAN NOT NULL DEFAULT true,
    require_face_verification BOOLEAN NOT NULL DEFAULT true,
    allow_backtrack BOOLEAN NOT NULL DEFAULT true,
    shuffle_questions BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create questions table
CREATE TABLE public.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES public.assignments(id) ON DELETE CASCADE NOT NULL,
    question_text TEXT NOT NULL,
    question_type question_type NOT NULL DEFAULT 'mcq',
    order_index INT NOT NULL DEFAULT 0,
    points DECIMAL(5,2) NOT NULL DEFAULT 1.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create answers table (for MCQ options)
CREATE TABLE public.answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE NOT NULL,
    answer_text TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT false,
    order_index INT NOT NULL DEFAULT 0
);

-- Create submissions table
CREATE TABLE public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES public.assignments(id) ON DELETE CASCADE NOT NULL,
    student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    status submission_status NOT NULL DEFAULT 'in_progress',
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    submitted_at TIMESTAMPTZ,
    score DECIMAL(5,2),
    suspicious_count INT NOT NULL DEFAULT 0,
    face_verified BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (assignment_id, student_id)
);

-- Create student_answers table
CREATE TABLE public.student_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID REFERENCES public.submissions(id) ON DELETE CASCADE NOT NULL,
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE NOT NULL,
    selected_answer_id UUID REFERENCES public.answers(id) ON DELETE SET NULL,
    open_answer_text TEXT,
    points_awarded DECIMAL(5,2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (submission_id, question_id)
);

-- Create proctoring_events table for surveillance logs
CREATE TABLE public.proctoring_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID REFERENCES public.submissions(id) ON DELETE CASCADE NOT NULL,
    event_type TEXT NOT NULL,
    event_data JSONB,
    severity TEXT NOT NULL DEFAULT 'info',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proctoring_events ENABLE ROW LEVEL SECURITY;

-- Create security definer function for role checking
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = _user_id
          AND role = _role
    )
$$;

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON public.assignments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_student_answers_updated_at BEFORE UPDATE ON public.student_answers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to automatically create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (user_id, email, first_name, last_name)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'last_name', '')
    );
    
    -- Default role is student
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student');
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger to create profile on user signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- RLS Policies for user_roles (read-only for users)
CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);

-- RLS Policies for courses
CREATE POLICY "Professors can create courses" ON public.courses FOR INSERT WITH CHECK (auth.uid() = professor_id AND public.has_role(auth.uid(), 'professor'));
CREATE POLICY "Anyone can view courses" ON public.courses FOR SELECT USING (true);
CREATE POLICY "Professors can update their courses" ON public.courses FOR UPDATE USING (auth.uid() = professor_id);
CREATE POLICY "Professors can delete their courses" ON public.courses FOR DELETE USING (auth.uid() = professor_id);

-- RLS Policies for assignments
CREATE POLICY "Professors can create assignments" ON public.assignments FOR INSERT WITH CHECK (auth.uid() = professor_id AND public.has_role(auth.uid(), 'professor'));
CREATE POLICY "Users can view available assignments" ON public.assignments FOR SELECT USING (true);
CREATE POLICY "Professors can update their assignments" ON public.assignments FOR UPDATE USING (auth.uid() = professor_id);
CREATE POLICY "Professors can delete their assignments" ON public.assignments FOR DELETE USING (auth.uid() = professor_id);

-- RLS Policies for questions
CREATE POLICY "Professors can manage questions" ON public.questions FOR ALL USING (
    EXISTS (SELECT 1 FROM public.assignments WHERE id = assignment_id AND professor_id = auth.uid())
);
CREATE POLICY "Students can view questions during exam" ON public.questions FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.assignments a ON s.assignment_id = a.id
        WHERE s.student_id = auth.uid()
          AND a.id = assignment_id
          AND s.status = 'in_progress'
    )
);

-- RLS Policies for answers
CREATE POLICY "Professors can manage answers" ON public.answers FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.questions q
        JOIN public.assignments a ON q.assignment_id = a.id
        WHERE q.id = question_id AND a.professor_id = auth.uid()
    )
);
CREATE POLICY "Students can view answers during exam" ON public.answers FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.assignments a ON s.assignment_id = a.id
        JOIN public.questions q ON q.assignment_id = a.id
        WHERE s.student_id = auth.uid()
          AND q.id = question_id
          AND s.status = 'in_progress'
    )
);

-- RLS Policies for submissions
CREATE POLICY "Students can create their own submissions" ON public.submissions FOR INSERT WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Students can view their own submissions" ON public.submissions FOR SELECT USING (auth.uid() = student_id);
CREATE POLICY "Students can update their in-progress submissions" ON public.submissions FOR UPDATE USING (auth.uid() = student_id AND status = 'in_progress');
CREATE POLICY "Professors can view submissions for their assignments" ON public.submissions FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.assignments WHERE id = assignment_id AND professor_id = auth.uid())
);
CREATE POLICY "Professors can update submissions for grading" ON public.submissions FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.assignments WHERE id = assignment_id AND professor_id = auth.uid())
);

-- RLS Policies for student_answers
CREATE POLICY "Students can manage their own answers" ON public.student_answers FOR ALL USING (
    EXISTS (SELECT 1 FROM public.submissions WHERE id = submission_id AND student_id = auth.uid())
);
CREATE POLICY "Professors can view student answers" ON public.student_answers FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.assignments a ON s.assignment_id = a.id
        WHERE s.id = submission_id AND a.professor_id = auth.uid()
    )
);
CREATE POLICY "Professors can grade student answers" ON public.student_answers FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.assignments a ON s.assignment_id = a.id
        WHERE s.id = submission_id AND a.professor_id = auth.uid()
    )
);

-- RLS Policies for proctoring_events
CREATE POLICY "Students can create proctoring events for their submissions" ON public.proctoring_events FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.submissions WHERE id = submission_id AND student_id = auth.uid())
);
CREATE POLICY "Students can view their own proctoring events" ON public.proctoring_events FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.submissions WHERE id = submission_id AND student_id = auth.uid())
);
CREATE POLICY "Professors can view proctoring events for their assignments" ON public.proctoring_events FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.assignments a ON s.assignment_id = a.id
        WHERE s.id = submission_id AND a.professor_id = auth.uid()
    )
);