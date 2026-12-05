-- Independent, additive shared-tree storage.
CREATE TABLE IF NOT EXISTS public.shared_trees (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 1 AND 60),
 request_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_user_id,request_id)
);
CREATE TABLE IF NOT EXISTS public.shared_tree_ornaments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tree_id uuid NOT NULL REFERENCES public.shared_trees(id) ON DELETE CASCADE,
 participant_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 nickname text NOT NULL CHECK(char_length(btrim(nickname)) BETWEEN 1 AND 40),
 kind text NOT NULL CHECK(kind IN ('bauble','star','heart')),
 body text NOT NULL DEFAULT '' CHECK(char_length(body)<=160),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tree_id,participant_user_id)
);
CREATE INDEX IF NOT EXISTS shared_ornament_member ON public.shared_tree_ornaments(participant_user_id);
