BEGIN;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS telegram_authenticated boolean NOT NULL DEFAULT false;
ALTER TABLE public.friend_trees ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES public.users(id);
ALTER TABLE public.friend_results ADD COLUMN IF NOT EXISTS participant_user_id uuid REFERENCES public.users(id);
CREATE UNIQUE INDEX IF NOT EXISTS friend_tree_owner_unique ON public.friend_trees(owner_user_id) WHERE owner_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS friend_result_participant_unique ON public.friend_results(tree_id,participant_user_id) WHERE participant_user_id IS NOT NULL;
COMMIT;
