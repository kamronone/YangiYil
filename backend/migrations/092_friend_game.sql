CREATE TABLE IF NOT EXISTS public.friend_game_progress (
 tree_id uuid NOT NULL REFERENCES public.friend_trees(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 attempt_id uuid NOT NULL DEFAULT gen_random_uuid(),
 nickname varchar(40) NOT NULL,
 guesses smallint[] NOT NULL DEFAULT '{}'::smallint[],
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tree_id,user_id),
 CHECK(cardinality(guesses)<=10),
 CHECK(guesses <@ ARRAY[0,1,2,3]::smallint[])
);
