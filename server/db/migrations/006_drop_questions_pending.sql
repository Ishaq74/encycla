-- D-126: the Gemini / legacy review queue was never wired into the app. Drop it.
DROP TABLE IF EXISTS questions_pending;
