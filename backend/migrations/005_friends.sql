BEGIN;
CREATE TABLE IF NOT EXISTS friend_trees (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_hash char(64) NOT NULL,
 nickname varchar(40) NOT NULL CHECK(length(trim(nickname))>0),
 answers smallint[] NOT NULL CHECK(cardinality(answers)=10 AND array_position(answers,NULL) IS NULL AND answers <@ ARRAY[0,1,2,3]::smallint[]),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS friend_results (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tree_id uuid NOT NULL REFERENCES friend_trees(id) ON DELETE CASCADE,
 attempt_id uuid NOT NULL,
 nickname varchar(40) NOT NULL CHECK(length(trim(nickname))>0),
 score smallint NOT NULL CHECK(score BETWEEN 0 AND 10),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tree_id,attempt_id)
);
CREATE INDEX IF NOT EXISTS friend_results_rank ON friend_results(tree_id,score DESC,created_at,id);
COMMIT;
