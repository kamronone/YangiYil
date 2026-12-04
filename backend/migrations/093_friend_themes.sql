-- Additive migration; existing quizzes remain classic with unchanged answers/results.
ALTER TABLE public.friend_trees
 ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'classic' CHECK(theme IN ('classic','newyear','gifts')),
 ADD COLUMN IF NOT EXISTS gift_options text[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE public.friend_results
 ADD COLUMN IF NOT EXISTS gift_choice smallint CHECK(gift_choice BETWEEN 0 AND 3);
