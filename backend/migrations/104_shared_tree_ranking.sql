-- No automatic enrollment. Public ranking contains only explicitly opted-in trees.
CREATE TABLE IF NOT EXISTS public.shared_tree_ranking (
 tree_id uuid PRIMARY KEY REFERENCES public.shared_trees(id) ON DELETE CASCADE,
 published_at timestamptz NOT NULL DEFAULT now()
);
