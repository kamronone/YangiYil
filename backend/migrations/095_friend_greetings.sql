-- Additive migration. Existing accounts, trees and results are preserved.
CREATE TABLE IF NOT EXISTS public.friend_greetings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tree_id uuid NOT NULL REFERENCES public.friend_trees(id) ON DELETE CASCADE,
    sender_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 300),
    unlock_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(tree_id,sender_user_id)
);
