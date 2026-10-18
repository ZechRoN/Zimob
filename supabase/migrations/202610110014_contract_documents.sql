-- Reuse private storage and immutable document metadata for contracts.
alter table public.rental_document add column contract_id uuid;
alter table public.rental_document add constraint rental_document_contract_fk
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id);
alter table public.rental_document drop constraint rental_document_subject;
alter table public.rental_document add constraint rental_document_subject
 check(num_nonnulls(person_id,property_id,occurrence_id,contract_id)=1);
create index rental_document_contract on public.rental_document(company_id,contract_id,created_at desc);
