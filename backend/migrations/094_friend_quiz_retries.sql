-- One additional attempt per existing participant. The first result is immutable.
CREATE TABLE IF NOT EXISTS public.friend_quiz_retries (
    result_id uuid PRIMARY KEY REFERENCES public.friend_results(id) ON DELETE CASCADE,
    guesses smallint[] NOT NULL DEFAULT '{}'::smallint[],
    score smallint,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT friend_retry_guesses_valid CHECK (
        cardinality(guesses) BETWEEN 0 AND 10 AND
        array_position(guesses,NULL) IS NULL AND
        guesses <@ ARRAY[0,1,2,3]::smallint[]
    ),
    CONSTRAINT friend_retry_score_valid CHECK (
        (score IS NULL AND cardinality(guesses)<10) OR
        (score IS NOT NULL AND score BETWEEN 0 AND 10 AND cardinality(guesses)=10)
    )
);
