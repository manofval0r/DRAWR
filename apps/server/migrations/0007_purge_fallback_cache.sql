-- Rows written by the removed LLM judge can't be told apart from Wikipedia ones.
-- It is only a cache: real answers are looked up again on next use.
DELETE FROM cached_fallback_answers;
