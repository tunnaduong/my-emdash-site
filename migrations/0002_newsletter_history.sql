CREATE TABLE IF NOT EXISTS blog_newsletter_subscribers (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active', token TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), unsubscribed_at TEXT
);
CREATE TABLE IF NOT EXISTS newsletter_delivery (
  campaign TEXT, subscriber TEXT, state TEXT, PRIMARY KEY(campaign,subscriber)
);
CREATE TABLE IF NOT EXISTS newsletter_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber TEXT NOT NULL REFERENCES blog_newsletter_subscribers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, subject TEXT, state TEXT NOT NULL, created_at TEXT
);
CREATE INDEX IF NOT EXISTS newsletter_history_recipient ON newsletter_history(subscriber,id);
-- Never recreate erased history when the migration runs again.
CREATE TABLE IF NOT EXISTS newsletter_imports (name TEXT PRIMARY KEY);
INSERT INTO newsletter_history(subscriber,kind,subject,state)
SELECT d.subscriber, CASE WHEN d.campaign LIKE 'sent:%' THEN 'post' ELSE 'manual' END,
       p.title, d.state
FROM newsletter_delivery d JOIN blog_newsletter_subscribers s ON s.id=d.subscriber
LEFT JOIN ec_posts p ON d.campaign='sent:' || p.id
WHERE NOT EXISTS (SELECT 1 FROM newsletter_imports WHERE name='legacy');
INSERT OR IGNORE INTO newsletter_imports VALUES ('legacy');
