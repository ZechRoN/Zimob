alter table public.person
  add column email_2 text check (email_2 is null or char_length(email_2) between 3 and 200),
  add column email_3 text check (email_3 is null or char_length(email_3) between 3 and 200),
  add column email_4 text check (email_4 is null or char_length(email_4) between 3 and 200);
