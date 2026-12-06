-- PAC-RM-01-CORR-01: Owner-approved supplemental slot, never a rewrite of0030.
begin;
lock table public.roadmap_project_guards, public.project_tasks, public.workflow_runs,
 public.project_task_runs, public.audit_events in share row exclusive mode;

create function public.attachment_audit_shape(a public.audit_events) returns boolean language sql immutable as $$
 select coalesce(case when jsonb_typeof(a.metadata)='object' then
 a.workspace_id is not null and a.entity_id is not null and a.entity_type='project_task_run'
 and (select count(*)=3 from jsonb_object_keys(a.metadata))
 and jsonb_typeof(a.metadata->'taskId')='string' and (a.metadata->>'taskId') ~ '^[a-z0-9][a-z0-9._-]{0,63}$'
 and jsonb_typeof(a.metadata->'projectId')='string' and (a.metadata->>'projectId') ~ '^[a-z0-9][a-z0-9._-]{0,63}$'
 and jsonb_typeof(a.metadata->'runId')='string' and (a.metadata->>'runId') ~ '^[a-z0-9][a-z0-9._-]{0,63}$'
 else false end,false); $$;

do $$ begin
 if exists(select 1 from public.audit_events a where a.event_type='task.run_attached' and
  (not public.attachment_audit_shape(a)
   or not exists(select 1 from public.project_tasks t where t.workspace_id=a.workspace_id and t.project_key=a.metadata->>'projectId' and t.task_key=a.metadata->>'taskId')
   or exists(select 1 from public.project_task_runs l where l.id=a.entity_id and
     (l.workspace_id,l.project_key,l.task_key,l.run_id) is distinct from (a.workspace_id,a.metadata->>'projectId',a.metadata->>'taskId',a.metadata->>'runId'))
   or exists(select 1 from public.project_task_runs l where l.workspace_id=a.workspace_id and l.run_id=a.metadata->>'runId' and
     (l.project_key,l.task_key) is distinct from (a.metadata->>'projectId',a.metadata->>'taskId'))
   or exists(select 1 from public.workflow_runs r where r.workspace_id=a.workspace_id and r.runtime_id=a.metadata->>'runId' and r.project_id is distinct from a.metadata->>'projectId')
   or exists(select 1 from public.audit_events b where b.event_type='task.run_attached' and b.workspace_id=a.workspace_id and b.metadata->>'runId'=a.metadata->>'runId' and
     (b.metadata->>'projectId',b.metadata->>'taskId') is distinct from (a.metadata->>'projectId',a.metadata->>'taskId'))))
 then raise exception using errcode='23514',message='Attachment legacy evidence unavailable.';end if;
end $$;

alter table public.project_task_runs add column attachment_recorded_transaction_id bigint;
alter table public.audit_events add column attachment_recorded_transaction_id bigint;
create index attachment_audit_task on public.audit_events(workspace_id,(metadata->>'projectId'),(metadata->>'taskId'))
 where event_type='task.run_attached' and entity_type='project_task_run';
create index attachment_audit_run on public.audit_events(workspace_id,(metadata->>'runId'))
 where event_type='task.run_attached' and entity_type='project_task_run';

create function public.attachment_correction_available() returns boolean language sql stable as $$
 select current_setting('transaction_isolation')='read committed'; $$;
create function public.attachment_require_rc() returns void language plpgsql as $$
begin if not public.attachment_correction_available() then raise exception using errcode='23514',message='Attachment isolation unavailable.';end if;end; $$;
create function public.attachment_has_history(w uuid,p text,t text) returns boolean language sql volatile as $$
 select exists(select 1 from public.project_task_runs where workspace_id=w and project_key=p and task_key=t)
 or exists(select 1 from public.audit_events a where a.workspace_id=w and a.event_type='task.run_attached' and a.entity_type='project_task_run' and a.metadata->>'projectId'=p and a.metadata->>'taskId'=t); $$;
create function public.attachment_owner_lock(w uuid,a uuid) returns void language plpgsql as $$
begin
 perform u.id from public.users u join public.workspace_members m on m.user_id=u.id and m.workspace_id=w
 join public.workspaces ws on ws.id=m.workspace_id join public.member_role_assignments ra on ra.member_id=m.id join public.roles r on r.id=ra.role_id
 where u.id=a and u.status='active' and m.status='active' and ws.status in ('active','demo') and r.code='owner'
 and (r.workspace_id=w or r.workspace_id is null and r.is_system) for share of u,m,ws,ra,r;
 if not found then raise exception using errcode='23514',message='Attachment authority unavailable.';end if;
end; $$;
create function public.attachment_link_guard() returns trigger language plpgsql as $$
begin
 if TG_OP<>'INSERT' then raise exception using errcode='55000',message='Attachment identity is durable.';end if;
 perform public.attachment_require_rc();
 -- Link UUIDs are a global identity namespace, including retained audit-only facts.
 -- Integrity-only lookup; no foreign row content is returned to an application projection.
 if exists(select 1 from public.audit_events retained where retained.event_type='task.run_attached'
  and retained.entity_type='project_task_run' and retained.entity_id=new.id) then
  raise exception using errcode='23514',message='Attachment identity unavailable.';
 end if;
 perform project_key from public.projects where workspace_id=new.workspace_id and project_key=new.project_key and status in ('active','paused') for share;
 if not found then raise exception using errcode='23503',message='Attachment project unavailable.';end if;
 insert into public.roadmap_project_guards(workspace_id,project_key) values(new.workspace_id,new.project_key) on conflict do nothing;
 perform project_key from public.roadmap_project_guards where workspace_id=new.workspace_id and project_key=new.project_key for update;
 if not found then raise exception using errcode='23514',message='Attachment guard unavailable.';end if;
 perform task_key from public.project_tasks where workspace_id=new.workspace_id and project_key=new.project_key and task_key=new.task_key for update;
 if not found then raise exception using errcode='23503',message='Attachment task unavailable.';end if;
 perform runtime_id from public.workflow_runs where workspace_id=new.workspace_id and project_id=new.project_key and runtime_id=new.run_id for share;
 if not found then raise exception using errcode='23503',message='Attachment Run unavailable.';end if;
 if exists(select 1 from public.audit_events a where a.workspace_id=new.workspace_id and a.event_type='task.run_attached' and a.entity_type='project_task_run' and a.metadata->>'runId'=new.run_id
   and (a.metadata->>'projectId',a.metadata->>'taskId') is distinct from (new.project_key,new.task_key)) then raise exception using errcode='23505',message='Attachment ownership unavailable.';end if;
 new.attachment_recorded_transaction_id:=txid_current();return new;
end; $$;
create trigger attachment_link_guard before insert or update or delete on public.project_task_runs for each row execute function public.attachment_link_guard();
create function public.attachment_audit_guard() returns trigger language plpgsql as $$
declare l public.project_task_runs;
begin
 if TG_OP<>'INSERT' and old.event_type='task.run_attached' then raise exception using errcode='55000',message='Attachment audit is immutable.';end if;
 if TG_OP<>'DELETE' and new.event_type='task.run_attached' then
  if TG_OP<>'INSERT' or not public.attachment_audit_shape(new) then raise exception using errcode='23514',message='Attachment audit unavailable.';end if;
  perform public.attachment_require_rc();
  perform public.attachment_owner_lock(new.workspace_id,new.actor_user_id);
  select * into l from public.project_task_runs where id=new.entity_id and workspace_id=new.workspace_id;
  if not found or l.attachment_recorded_transaction_id is distinct from txid_current()
   or (l.project_key,l.task_key,l.run_id) is distinct from (new.metadata->>'projectId',new.metadata->>'taskId',new.metadata->>'runId')
   then raise exception using errcode='23514',message='Attachment source unavailable.';end if;
  perform public.attachment_require_rc();
 perform project_key from public.projects where workspace_id=l.workspace_id and project_key=l.project_key and status in ('active','paused') for share;
 if not found then raise exception using errcode='23503',message='Attachment project unavailable.';end if;
 insert into public.roadmap_project_guards(workspace_id,project_key) values(l.workspace_id,l.project_key) on conflict do nothing;
 perform project_key from public.roadmap_project_guards where workspace_id=l.workspace_id and project_key=l.project_key for update;
 if not found then raise exception using errcode='23514',message='Attachment guard unavailable.';end if;
 perform task_key from public.project_tasks where workspace_id=l.workspace_id and project_key=l.project_key and task_key=l.task_key for update;
 if not found then raise exception using errcode='23503',message='Attachment task unavailable.';end if;
 perform runtime_id from public.workflow_runs where workspace_id=l.workspace_id and project_id=l.project_key and runtime_id=l.run_id for share;
 if not found then raise exception using errcode='23503',message='Attachment Run unavailable.';end if;
 if exists(select 1 from public.audit_events a where a.workspace_id=l.workspace_id and a.event_type='task.run_attached' and a.entity_type='project_task_run' and a.metadata->>'runId'=l.run_id
   and (a.metadata->>'projectId',a.metadata->>'taskId') is distinct from (l.project_key,l.task_key)) then raise exception using errcode='23505',message='Attachment ownership unavailable.';end if;
  new.attachment_recorded_transaction_id:=txid_current();
 elsif TG_OP<>'DELETE' and new.attachment_recorded_transaction_id is not null then
  raise exception using errcode='23514',message='Attachment stamp unavailable.';
 end if;
 if TG_OP='DELETE' then return old;else return new;end if;
end; $$;
create trigger attachment_audit_guard before insert or update or delete on public.audit_events for each row execute function public.attachment_audit_guard();
create function public.attachment_pair_guard() returns trigger language plpgsql as $$
declare l public.project_task_runs;proof public.audit_events;link_id uuid;w uuid;n integer;
begin
 if TG_TABLE_NAME='audit_events' then
  if new.event_type<>'task.run_attached' then return null;end if;link_id:=new.entity_id;w:=new.workspace_id;
 else link_id:=new.id;w:=new.workspace_id;end if;
 select * into l from public.project_task_runs where id=link_id and workspace_id=w;
 if not found or l.attachment_recorded_transaction_id is distinct from txid_current() then raise exception using errcode='23514',message='Attachment pair unavailable.';end if;
 select count(*) into n from public.audit_events where workspace_id=w and entity_id=link_id and event_type='task.run_attached';
 select * into proof from public.audit_events where workspace_id=w and entity_id=link_id and event_type='task.run_attached';
 if n<>1 or not public.attachment_audit_shape(proof) or proof.attachment_recorded_transaction_id is distinct from l.attachment_recorded_transaction_id
  or (l.project_key,l.task_key,l.run_id) is distinct from (proof.metadata->>'projectId',proof.metadata->>'taskId',proof.metadata->>'runId') then raise exception using errcode='23514',message='Attachment pair unavailable.';end if;
 perform public.attachment_owner_lock(w,proof.actor_user_id);
 perform public.attachment_require_rc();
 perform project_key from public.projects where workspace_id=w and project_key=l.project_key and status in ('active','paused') for share;
 if not found then raise exception using errcode='23503',message='Attachment project unavailable.';end if;
 insert into public.roadmap_project_guards(workspace_id,project_key) values(w,l.project_key) on conflict do nothing;
 perform project_key from public.roadmap_project_guards where workspace_id=w and project_key=l.project_key for update;
 if not found then raise exception using errcode='23514',message='Attachment guard unavailable.';end if;
 perform task_key from public.project_tasks where workspace_id=w and project_key=l.project_key and task_key=l.task_key for update;
 if not found then raise exception using errcode='23503',message='Attachment task unavailable.';end if;
 perform runtime_id from public.workflow_runs where workspace_id=w and project_id=l.project_key and runtime_id=l.run_id for share;
 if not found then raise exception using errcode='23503',message='Attachment Run unavailable.';end if;
 if exists(select 1 from public.audit_events retained where retained.workspace_id=w and retained.event_type='task.run_attached' and retained.entity_type='project_task_run' and retained.metadata->>'runId'=l.run_id
   and (retained.metadata->>'projectId',retained.metadata->>'taskId') is distinct from (l.project_key,l.task_key)) then raise exception using errcode='23505',message='Attachment ownership unavailable.';end if;
 return null;
end; $$;
create constraint trigger attachment_link_pair after insert on public.project_task_runs deferrable initially deferred for each row execute function public.attachment_pair_guard();
create constraint trigger attachment_audit_pair after insert on public.audit_events deferrable initially deferred for each row execute function public.attachment_pair_guard();
create function public.attachment_task_identity_guard() returns trigger language plpgsql as $$
begin
 if TG_OP='DELETE' or (new.id,new.workspace_id,new.project_key,new.task_key) is distinct from (old.id,old.workspace_id,old.project_key,old.task_key) then
  perform public.attachment_require_rc();
  if public.attachment_has_history(old.workspace_id,old.project_key,old.task_key) then raise exception using errcode='55000',message='Historical task identity is durable.';end if;
 end if;
 if TG_OP='DELETE' then return old;else return new;end if;
end; $$;
create trigger attachment_task_identity_guard before update or delete on public.project_tasks for each row execute function public.attachment_task_identity_guard();
create trigger attachment_links_no_truncate before truncate on public.project_task_runs execute function public.roadmap_immutable();
create trigger attachment_audit_no_truncate before truncate on public.audit_events execute function public.roadmap_immutable();
create trigger attachment_tasks_no_truncate before truncate on public.project_tasks execute function public.roadmap_immutable();

create or replace function public.epic_prework(w uuid,p text,t text) returns boolean language plpgsql volatile as $$
begin return ( select public.attachment_correction_available() and not exists(select 1 from public.controller_project_tasks where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from public.controller_development_runs where workspace_id=w and project_key=p and project_task_key=t)
 and not exists(select 1 from public.project_task_runs where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from public.project_task_planning_requests where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from public.executor_run_authorities a join public.project_task_feature_plans f on f.workspace_id=a.workspace_id and f.project_key=a.project_key and f.plan_key=a.plan_id where f.workspace_id=w and f.project_key=p and f.task_key=t)
 and not exists(select 1 from public.executor_attempt_exposures a join public.project_task_feature_plans f on f.workspace_id=a.workspace_id and f.project_key=a.project_key and f.plan_key=a.plan_id where f.workspace_id=w and f.project_key=p and f.task_key=t)
 and not exists(select 1 from public.roadmap_approval_bindings where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from public.controller_owner_gate_bindings where workspace_id=w and project_key=p and task_key=t)
 and not public.attachment_has_history(w,p,t));end; $$;
commit;
