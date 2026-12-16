-- EmDash seed assigns the import time to published_at. Run once after import.
UPDATE ec_posts
SET published_at = original_date
WHERE status = 'published' AND original_date IS NOT NULL AND original_date <> '';
