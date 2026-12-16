CREATE TABLE IF NOT EXISTS blog_reactions (
    post_id TEXT NOT NULL REFERENCES ec_posts(id) ON DELETE CASCADE,
    visitor TEXT NOT NULL,
    reaction TEXT NOT NULL CHECK (reaction IN ('like','love','care','haha','wow','sad','angry')),
    PRIMARY KEY (post_id, visitor)
) WITHOUT ROWID;
