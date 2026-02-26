-- Migration: Add enrollment notification system
-- Date: 2026-02-25
-- Description: Adds functions and policies for admin management and enrollment notifications

-- Note: Email sending is handled by the client calling the Edge Function directly
-- after successful enrollment to avoid dependency on pg_net extension

-- Add admin policies for complete user management
CREATE POLICY "Admins can insert user_roles"
ON public.user_roles
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete user_roles"
ON public.user_roles
FOR DELETE
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update profiles"
ON public.profiles
FOR UPDATE
USING (has_role(auth.uid(), 'admin'));

-- Create a view for easy user management by admins
CREATE OR REPLACE VIEW public.user_management_view AS
SELECT 
  p.id,
  p.user_id,
  p.email,
  p.first_name,
  p.last_name,
  p.face_registered_at,
  p.created_at as registered_at,
  ARRAY_AGG(DISTINCT ur.role) FILTER (WHERE ur.role IS NOT NULL) as roles,
  COUNT(DISTINCT ce.id) as enrolled_courses_count,
  COUNT(DISTINCT c.id) as created_courses_count,
  COUNT(DISTINCT s.id) as submissions_count
FROM public.profiles p
LEFT JOIN public.user_roles ur ON p.user_id = ur.user_id
LEFT JOIN public.course_enrollments ce ON p.user_id = ce.student_id
LEFT JOIN public.courses c ON p.user_id = c.professor_id
LEFT JOIN public.submissions s ON p.user_id = s.student_id
GROUP BY p.id, p.user_id, p.email, p.first_name, p.last_name, p.face_registered_at, p.created_at;

-- Note: Views don't support RLS directly in PostgreSQL
-- Access control is handled via the SECURITY DEFINER function below
-- which checks admin role before returning data

CREATE OR REPLACE FUNCTION public.get_all_users_for_admin()
RETURNS TABLE (
  id UUID,
  user_id UUID,
  email TEXT,
  first_name TEXT,
  last_name TEXT,
  face_registered_at TIMESTAMPTZ,
  registered_at TIMESTAMPTZ,
  roles app_role[],
  enrolled_courses_count BIGINT,
  created_courses_count BIGINT,
  submissions_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if the calling user is an admin
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Access denied. Admin role required.';
  END IF;
  
  RETURN QUERY
  SELECT 
    p.id,
    p.user_id,
    p.email,
    p.first_name,
    p.last_name,
    p.face_registered_at,
    p.created_at as registered_at,
    ARRAY_AGG(DISTINCT ur.role) FILTER (WHERE ur.role IS NOT NULL) as roles,
    COUNT(DISTINCT ce.id) as enrolled_courses_count,
    COUNT(DISTINCT c.id) as created_courses_count,
    COUNT(DISTINCT s.id) as submissions_count
  FROM public.profiles p
  LEFT JOIN public.user_roles ur ON p.user_id = ur.user_id
  LEFT JOIN public.course_enrollments ce ON p.user_id = ce.student_id
  LEFT JOIN public.courses c ON p.user_id = c.professor_id
  LEFT JOIN public.submissions s ON p.user_id = s.student_id
  GROUP BY p.id, p.user_id, p.email, p.first_name, p.last_name, p.face_registered_at, p.created_at
  ORDER BY p.created_at DESC;
END;
$$;

-- Create function to update user role (admin only)
CREATE OR REPLACE FUNCTION public.admin_update_user_role(
  target_user_id UUID,
  new_role app_role,
  add_role BOOLEAN DEFAULT true
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if the calling user is an admin
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Access denied. Admin role required.';
  END IF;
  
  IF add_role THEN
    -- Add the role (if not already present)
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, new_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    -- Remove the role
    DELETE FROM public.user_roles
    WHERE user_id = target_user_id AND role = new_role;
  END IF;
  
  RETURN true;
END;
$$;

-- Create function to delete user account (admin only)
CREATE OR REPLACE FUNCTION public.admin_delete_user_account(
  target_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if the calling user is an admin
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Access denied. Admin role required.';
  END IF;
  
  -- Prevent deleting the last admin
  IF has_role(target_user_id, 'admin') THEN
    IF (SELECT COUNT(*) FROM public.user_roles WHERE role = 'admin') <= 1 THEN
      RAISE EXCEPTION 'Cannot delete the last admin account.';
    END IF;
  END IF;
  
  -- Delete from auth.users (this will cascade to profiles and user_roles)
  DELETE FROM auth.users WHERE id = target_user_id;
  
  RETURN true;
END;
$$;

-- Create notification when student enrolls in a course
CREATE OR REPLACE FUNCTION public.create_enrollment_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  course_title TEXT;
BEGIN
  -- Get course title
  SELECT title INTO course_title
  FROM public.courses
  WHERE id = NEW.course_id;
  
  -- Create notification for the student
  INSERT INTO public.notifications (user_id, title, message, type, related_id)
  VALUES (
    NEW.student_id,
    'Inscription confirmée',
    'Vous êtes maintenant inscrit au cours: ' || course_title,
    'success',
    NEW.course_id
  );
  
  -- Create notification for the professor
  INSERT INTO public.notifications (user_id, title, message, type, related_id)
  SELECT 
    professor_id,
    'Nouvelle inscription',
    (SELECT first_name || ' ' || last_name FROM public.profiles WHERE user_id = NEW.student_id) || 
    ' s''est inscrit à votre cours: ' || course_title,
    'info',
    NEW.course_id
  FROM public.courses
  WHERE id = NEW.course_id;
  
  RETURN NEW;
END;
$$;

-- Create trigger for enrollment notifications
CREATE TRIGGER trigger_create_enrollment_notification
  AFTER INSERT ON public.course_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.create_enrollment_notification();

-- Add index for better performance on user management queries
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_student_id ON public.course_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id, created_at DESC);

-- Comment on functions for documentation
COMMENT ON FUNCTION public.get_all_users_for_admin() IS 'Returns all users with their roles and statistics. Admin only.';
COMMENT ON FUNCTION public.admin_update_user_role(UUID, app_role, BOOLEAN) IS 'Add or remove a role from a user. Admin only.';
COMMENT ON FUNCTION public.admin_delete_user_account(UUID) IS 'Delete a user account. Admin only. Cannot delete the last admin.';
