-- Migration script to add answers to existing true_false questions that don't have any
-- This fixes the "⚠️ Cette question n'a pas de réponses configurées" error

-- Insert "Vrai" answer for all true_false questions without answers
INSERT INTO answers (question_id, answer_text, is_correct, order_index)
SELECT 
  q.id as question_id,
  'Vrai' as answer_text,
  false as is_correct, -- By default, neither is correct - teacher will need to mark the correct one
  0 as order_index
FROM questions q
WHERE q.question_type = 'true_false'
  AND NOT EXISTS (
    SELECT 1 FROM answers a 
    WHERE a.question_id = q.id 
    AND a.answer_text = 'Vrai'
  );

-- Insert "Faux" answer for all true_false questions without answers
INSERT INTO answers (question_id, answer_text, is_correct, order_index)
SELECT 
  q.id as question_id,
  'Faux' as answer_text,
  false as is_correct, -- By default, neither is correct - teacher will need to mark the correct one
  1 as order_index
FROM questions q
WHERE q.question_type = 'true_false'
  AND NOT EXISTS (
    SELECT 1 FROM answers a 
    WHERE a.question_id = q.id 
    AND a.answer_text = 'Faux'
  );

-- Verify the fix
SELECT 
  q.question_text,
  q.question_type,
  COUNT(a.id) as answer_count,
  STRING_AGG(a.answer_text || ' (' || CASE WHEN a.is_correct THEN 'correct' ELSE 'incorrect' END || ')', ', ') as answers
FROM questions q
LEFT JOIN answers a ON a.question_id = q.id
WHERE q.question_type = 'true_false'
GROUP BY q.id, q.question_text, q.question_type;
