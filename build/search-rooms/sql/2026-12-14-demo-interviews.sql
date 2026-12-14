-- Demo account: Client Interviews sample for the Head of Heat Networks demo room (14 Dec 2026).
-- Panel names are placeholders ({hm}, {people}, {cfo}) filled in with the loaded prospect's people.
-- Candidates are the demo's fictional ones. The page stays switched off for the demo until Josh turns it on.
delete from public.search_interviews where search_id = 'a0a0a0a0-0000-4000-8000-00000000a002';
delete from public.search_offers where search_id = 'a0a0a0a0-0000-4000-8000-00000000a002';

insert into public.search_interviews (id, search_id, candidate_id, stage, starts_at, place, panel, status, pack, cand_after, outcome, outcome_name, outcome_at) values
 ('a0a0a0a0-0000-4000-8000-0000000b0001', 'a0a0a0a0-0000-4000-8000-00000000a002', 'a67f990e-0beb-4f01-8cf8-24142f5490ed', 'Stage 1', '2026-12-10 10:00+00', '{short}, {office}', '{"{hm}","{people}"}', 'done', '{}', 'Very keen. The heat business is the draw.', 'through', '{people}', '2026-12-11 12:00+00'),
 ('a0a0a0a0-0000-4000-8000-0000000b0002', 'a0a0a0a0-0000-4000-8000-00000000a002', 'db9437a5-3bc4-414f-a135-38a273be96f4', 'Stage 1', '2026-12-11 14:00+00', '{short}, {office}', '{"{hm}","{people}"}', 'booked', '{}', 'Keen, but has another process running.', null, null, null),
 ('a0a0a0a0-0000-4000-8000-0000000b0003', 'a0a0a0a0-0000-4000-8000-00000000a002', '8a044a21-0d24-4c89-9f2b-916bdc079ba8', 'Stage 1', '2026-12-16 11:00+00', '{short}, {office}', '{"{hm}","{people}"}', 'booked',
   '{"probe":[{"area":"Delivery and adoption","why":"Has led investments, not yet a build programme.","q":"Walk us through a scheme you took from investment decision to first heat. Where did it slip?"}],"cand_view":"Keen. Wants to know how much freedom the role has to choose schemes.","cand_view_at":"Josh, after his call with Sophie"}', null, null, null, null),
 ('a0a0a0a0-0000-4000-8000-0000000b0004', 'a0a0a0a0-0000-4000-8000-00000000a002', 'a67f990e-0beb-4f01-8cf8-24142f5490ed', 'Stage 2', '2026-12-18 14:00+00', 'Teams', '{"{hm}","{cfo}"}', 'booked',
   '{"cand_view":"Preparing the investment case. Wants ten minutes on the numbers before the presentation.","cand_view_at":"Josh, after his call with Rachel"}', null, null, null, null),
 ('a0a0a0a0-0000-4000-8000-0000000b0005', 'a0a0a0a0-0000-4000-8000-00000000a002', '639abe62-bb81-453d-8da8-fb6ddea28883', 'Stage 1', '2026-12-09 15:00+00', 'Teams', '{"{hm}","{people}"}', 'done', '{}', null, 'no', '{hm}', '2026-12-10 09:00+00');

insert into public.interview_feedback (interview_id, search_id, panellist, source, scores, call, note, status, sent_at) values
 ('a0a0a0a0-0000-4000-8000-0000000b0001', 'a0a0a0a0-0000-4000-8000-00000000a002', '{hm}', 'self', '[5,5,4,4,5,4]', 'through', 'Best commercial grip of anyone we have met.', 'sent', '2026-12-10 16:00+00'),
 ('a0a0a0a0-0000-4000-8000-0000000b0001', 'a0a0a0a0-0000-4000-8000-00000000a002', '{people}', 'self', '[5,4,4,4,5,5]', 'through', '', 'sent', '2026-12-11 09:00+00'),
 ('a0a0a0a0-0000-4000-8000-0000000b0002', 'a0a0a0a0-0000-4000-8000-00000000a002', '{hm}', 'self', '[4,5,3,5,4,4]', 'talk', 'Strong on investment cases. Less sure on delivery.', 'sent', '2026-12-12 09:30+00'),
 ('a0a0a0a0-0000-4000-8000-0000000b0002', 'a0a0a0a0-0000-4000-8000-00000000a002', '{people}', 'call', '[4,5,5,5,4,4]', 'through', '', 'sent', '2026-12-12 11:00+00'),
 ('a0a0a0a0-0000-4000-8000-0000000b0005', 'a0a0a0a0-0000-4000-8000-00000000a002', '{hm}', 'self', '[5,4,3,3,3,3]', 'no', '', 'sent', '2026-12-09 17:00+00'),
 ('a0a0a0a0-0000-4000-8000-0000000b0005', 'a0a0a0a0-0000-4000-8000-00000000a002', '{people}', 'self', '[4,4,3,3,3,3]', 'no', '', 'sent', '2026-12-10 08:30+00');
