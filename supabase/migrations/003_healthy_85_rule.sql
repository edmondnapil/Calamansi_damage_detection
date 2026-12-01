-- 003: a leaf is Healthy only when the model's P(Healthy) is at least 0.85; otherwise Damaged.
--
-- New detections already follow this rule (backend/predict.py). This migration applies it to records
-- saved earlier, so Logs, Reports and statistics agree: rows saved as Healthy with P(Healthy) < 0.85
-- become Damaged, and their confidence becomes the model's P(Damaged) for that photo. No row is
-- deleted and the stored model probabilities (prob_healthy, prob_damaged) are not changed.
--
-- Optional preview (how many records will change):
--   select count(*) from public.detection_logs
--   where predicted_class = 'Healthy' and coalesce(prob_healthy, confidence) < 0.85;
--
-- Run once in the Supabase SQL editor. Running it again changes nothing.
begin;

update public.detection_logs
   set predicted_class = 'Damaged',
       confidence      = coalesce(prob_damaged, 1 - coalesce(prob_healthy, confidence))
 where predicted_class = 'Healthy'
   and coalesce(prob_healthy, confidence) < 0.85;

comment on column public.detection_logs.predicted_class is
    'Healthy when P(Healthy) >= 0.85, otherwise Damaged. Only for images that passed the calamansi-leaf check.';

commit;
