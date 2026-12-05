-- Minimal daily account-scoped activity; no raw links or message content.
CREATE TABLE IF NOT EXISTS public.daily_activity (
 day date NOT NULL,
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN (
 'section:home','section:tree','section:friends','section:cards','section:santa','section:advent',
 'section:capsule','section:games','section:predictions','section:shared','section:awards',
 'section:more','section:settings','section:cloud','source:direct','source:friend_invite',
 'source:santa_invite','source:shared_invite','source:section_link','source:other')),
 PRIMARY KEY(day,user_id,kind)
);
