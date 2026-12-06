-- PAC-RM-01. Local Epic facts only; no admission/execution authority or historical backfill.
begin;
create function epic_text(v text, n integer) returns boolean language sql immutable as $$
 select v is not null and char_length(v) between 1 and n
 and v=btrim(v, E' \t\n\r\v\f'||chr(160)||chr(5760)||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279))
 and v !~ '[[:cntrl:]]' and v !~ U&'[\0080-\009f]' and v !~* '(sk-[a-z0-9_-]{8,}|gh[pousr]_[a-z0-9]{8,}|github_pat_|bearer[[:space:]]|private key|DATABASE_URL|(token|password|api[_-]?key)[[:space:]]*[:=])'; $$;
-- JSON objects here have fixed ASCII schema keys; arrays preserve their validated order.
create function epic_json(v jsonb) returns text language plpgsql immutable strict as $$
declare out text; n numeric;
begin
 case jsonb_typeof(v)
 when 'object' then select '{'||coalesce(string_agg(to_jsonb(key)::text||':'||epic_json(value),',' order by key collate "C"),'')||'}' into out from jsonb_each(v);
 when 'array' then select '['||coalesce(string_agg(epic_json(value),',' order by ord),'')||']' into out from jsonb_array_elements(v) with ordinality a(value,ord);
 when 'number' then n:=(v::text)::numeric;
  if n<>trunc(n) or abs(n)>2147483647 then raise exception using errcode='23514',message='Epic canonical number outside integer domain.';end if;out:=(n::bigint)::text;
 else out:=v::text; end case;return out;
end; $$;
create function epic_hash(v jsonb) returns text language sql immutable strict as $$ select encode(sha256(convert_to(epic_json(v),'UTF8')),'hex'); $$;
-- PostgreSQL's native UTF8 ordering differs from JS for astral/BMP pairs.
create function epic_utf16(v text) returns text language plpgsql immutable strict as $$
declare out text:=''; c integer; i integer;
begin for i in 1..char_length(v) loop c:=ascii(substr(v,i,1));
 if c>65535 then c:=c-65536;out:=out||lpad(to_hex(55296+(c/1024)),4,'0')||lpad(to_hex(56320+(c%1024)),4,'0');
 else out:=out||lpad(to_hex(c),4,'0');end if;end loop;return out;end; $$;
create function epic_strings(v jsonb, minimum integer) returns boolean language plpgsql immutable as $$
declare item jsonb; last_key text; k text;
begin
 if v is null or jsonb_typeof(v)<>'array' or jsonb_array_length(v) not between minimum and 32 then return false;end if;
 for item in select value from jsonb_array_elements(v) loop
  if jsonb_typeof(item)<>'string' or not epic_text(item#>>'{}',1000) then return false;end if;
  k:=epic_utf16(item#>>'{}');if last_key is not null and k collate "C" <= last_key collate "C" then return false;end if;last_key:=k;
 end loop;return true;
end; $$;
create function epic_metadata(v jsonb) returns boolean language sql immutable as $$
 select coalesce(jsonb_typeof(v)='object' and (select array_agg(key order by key) from jsonb_object_keys(v) key)=array['acceptanceCriteria','description','nonGoals','objective','priority','title']
 and jsonb_typeof(v->'title')='string' and epic_text(v->>'title',200)
 and jsonb_typeof(v->'objective')='string' and epic_text(v->>'objective',1000)
 and (v->'description'='null'::jsonb or jsonb_typeof(v->'description')='string' and epic_text(v->>'description',4000))
 and (v->'priority'='null'::jsonb or jsonb_typeof(v->'priority')='string' and v->>'priority' in ('P0','P1','P2','P3','P4'))
 and epic_strings(v->'acceptanceCriteria',1) and epic_strings(v->'nonGoals',0),false); $$;
create function epic_time(v timestamptz) returns text language sql immutable strict as $$ select to_char(v at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'); $$;

create table roadmap_epics (
 workspace_id uuid not null,project_key text not null,epic_key text not null,
 id uuid not null unique default gen_random_uuid(),metadata jsonb not null check(epic_metadata(metadata)),
 status text not null check(status in ('draft','active','blocked','completed','cancelled')),
 revision integer not null check(revision>=1),blocker_reason text,
 completion jsonb,semantic_fingerprint text not null check(semantic_fingerprint ~ '^[a-f0-9]{64}$'),
 last_command_id text not null,last_actor_id uuid not null references users(id),intent_fingerprint text not null,
 created_at timestamptz not null,updated_at timestamptz not null,completed_at timestamptz,cancelled_at timestamptz,
 primary key(workspace_id,project_key,epic_key),foreign key(workspace_id,project_key) references projects(workspace_id,project_key),
 check(epic_key ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),check(last_command_id ~ '^[a-z0-9][a-z0-9._-]{0,39}$'),check(intent_fingerprint ~ '^[a-f0-9]{64}$'),
 check((status='blocked' and epic_text(blocker_reason,1000)) or (status<>'blocked' and blocker_reason is null)),
 check((status='completed')=(completed_at is not null) and (status='cancelled')=(cancelled_at is not null)),
 check((status='completed')=(completion is not null))
);
create table roadmap_task_epic_memberships (
 workspace_id uuid not null,project_key text not null,task_key text not null,epic_key text,
 membership_revision integer not null check(membership_revision>=1),last_command_id text not null,
 last_actor_id uuid not null references users(id),intent_fingerprint text not null,
 task_version_before integer not null,task_version_after integer not null,task_status text not null,
 created_at timestamptz not null,updated_at timestamptz not null,
 primary key(workspace_id,project_key,task_key),
 foreign key(workspace_id,project_key,task_key) references project_tasks(workspace_id,project_key,task_key),
 foreign key(workspace_id,project_key,epic_key) references roadmap_epics(workspace_id,project_key,epic_key),
 check(last_command_id ~ '^[a-z0-9][a-z0-9._-]{0,39}$'),check(intent_fingerprint ~ '^[a-f0-9]{64}$')
);
create unique index epic_audit_tenant_id on audit_events(workspace_id,id);
create table roadmap_epic_command_evidence (
 workspace_id uuid not null,command_id text not null,project_key text not null,actor_user_id uuid not null references users(id),
 operation text not null check(operation in ('createEpic','editEpicMetadata','transitionEpic','changeTaskEpicMembership')),
 intent jsonb not null,intent_fingerprint text not null,semantic_payload jsonb not null,semantic_fingerprint text not null,
 result_fingerprint text not null,audit_ids uuid[] not null,transaction_id bigint not null default txid_current(),
 primary key(workspace_id,command_id),unique(workspace_id,project_key,command_id),
 foreign key(workspace_id,command_id) references roadmap_owner_commands(workspace_id,command_id) deferrable initially deferred,
 foreign key(workspace_id,project_key) references projects(workspace_id,project_key)
);
create table roadmap_epic_events (
 workspace_id uuid not null,project_key text not null,epic_key text not null,next_revision integer not null,
 command_id text not null,actor_user_id uuid not null,intent_fingerprint text not null,event_kind text not null,
 before_snapshot jsonb,after_snapshot jsonb not null,audit_id uuid not null,transaction_id bigint not null default txid_current(),
 primary key(workspace_id,project_key,epic_key,next_revision),unique(workspace_id,project_key,epic_key,transaction_id),
 unique(workspace_id,command_id,epic_key),
 foreign key(workspace_id,project_key,epic_key) references roadmap_epics(workspace_id,project_key,epic_key),
 foreign key(workspace_id,project_key,command_id) references roadmap_epic_command_evidence(workspace_id,project_key,command_id) deferrable initially deferred,
 foreign key(workspace_id,audit_id) references audit_events(workspace_id,id) deferrable initially deferred
);
create table roadmap_epic_membership_events (
 workspace_id uuid not null,project_key text not null,task_key text not null,next_membership_revision integer not null,
 command_id text not null,actor_user_id uuid not null,intent_fingerprint text not null,
 before_snapshot jsonb,after_snapshot jsonb not null,audit_id uuid not null,
 source_epic_key text,destination_epic_key text,source_epic_revision integer,destination_epic_revision integer,
 transaction_id bigint not null default txid_current(),
 foreign key(workspace_id,project_key,source_epic_key,source_epic_revision) references roadmap_epic_events(workspace_id,project_key,epic_key,next_revision) deferrable initially deferred,
 foreign key(workspace_id,project_key,destination_epic_key,destination_epic_revision) references roadmap_epic_events(workspace_id,project_key,epic_key,next_revision) deferrable initially deferred,
 check((source_epic_key is null)=(source_epic_revision is null) and (destination_epic_key is null)=(destination_epic_revision is null)),
 primary key(workspace_id,project_key,task_key,next_membership_revision),unique(workspace_id,project_key,task_key,transaction_id),unique(workspace_id,command_id),
 foreign key(workspace_id,project_key,task_key) references roadmap_task_epic_memberships(workspace_id,project_key,task_key),
 foreign key(workspace_id,project_key,command_id) references roadmap_epic_command_evidence(workspace_id,project_key,command_id) deferrable initially deferred,
 foreign key(workspace_id,audit_id) references audit_events(workspace_id,id) deferrable initially deferred
);
create index roadmap_epic_discovery on roadmap_epics(workspace_id,project_key,status,epic_key);
create index roadmap_epic_members on roadmap_task_epic_memberships(workspace_id,project_key,epic_key,task_key);
create index roadmap_epic_event_command on roadmap_epic_events(workspace_id,command_id);
create index roadmap_epic_audit_command on audit_events(workspace_id,(metadata->>'commandId'))
 where event_type ~ '^roadmap[.]epic[._]' or event_type='roadmap.task_transition' and metadata->>'kind'='epic_membership_changed';

create function epic_semantic(r roadmap_epics) returns jsonb language sql immutable as $$
 select jsonb_build_object('projectId',r.project_key,'epicId',r.epic_key,'metadata',r.metadata,'status',r.status,'revision',r.revision,'blockerReason',r.blocker_reason,'completion',r.completion); $$;
create function epic_snapshot(r roadmap_epics) returns jsonb language sql immutable as $$
 select epic_semantic(r)||jsonb_build_object('fingerprint',r.semantic_fingerprint,'createdAt',epic_time(r.created_at),'updatedAt',epic_time(r.updated_at),'completedAt',epic_time(r.completed_at),'cancelledAt',epic_time(r.cancelled_at)); $$;
create function epic_member_snapshot(r roadmap_task_epic_memberships) returns jsonb language sql immutable as $$
 select jsonb_build_object('projectId',r.project_key,'taskId',r.task_key,'epicId',r.epic_key,'revision',r.membership_revision,'taskVersionBefore',r.task_version_before,'taskVersionAfter',r.task_version_after,'taskStatus',r.task_status); $$;
create function epic_members(w uuid,p text,e text) returns jsonb language sql stable as $$
 select coalesce(jsonb_agg(fact order by task_key collate "C"),'[]'::jsonb) from (
 select t.task_key,jsonb_build_object('taskId',t.task_key,'membershipRevision',m.membership_revision,'taskVersion',t.state_version,'status',t.status,'completedAt',epic_time(t.completed_at)) fact
 from roadmap_task_epic_memberships m join project_tasks t on t.workspace_id=m.workspace_id and t.project_key=m.project_key and t.task_key=m.task_key
 where m.workspace_id=w and m.project_key=p and m.epic_key=e order by t.task_key collate "C" limit 257) bounded; $$;
create function epic_lock(w uuid,p text,a uuid) returns void language plpgsql as $$
begin
 perform u.id from users u join workspace_members m on m.user_id=u.id and m.workspace_id=w
 join workspaces ws on ws.id=m.workspace_id join member_role_assignments ra on ra.member_id=m.id join roles r on r.id=ra.role_id
 where u.id=a and u.status='active' and m.status='active' and ws.status in ('active','demo')
 and r.code='owner' and (r.workspace_id=w or r.workspace_id is null and r.is_system) for share of u,m,ws,ra,r;
 if not found then raise exception using errcode='23514',message='Epic authority unavailable.';end if;
 perform pr.project_key from projects pr join workspaces ws on ws.id=pr.workspace_id where pr.workspace_id=w and pr.project_key=p and pr.status='active' and ws.status in ('active','demo') for share of pr,ws;
 if not found then raise exception using errcode='23514',message='Epic project unavailable.';end if;
 insert into roadmap_project_guards(workspace_id,project_key) values(w,p) on conflict do nothing;
 perform project_key from roadmap_project_guards where workspace_id=w and project_key=p for update;
end; $$;
create function epic_prework(w uuid,p text,t text) returns boolean language sql stable as $$
 select not exists(select 1 from controller_project_tasks where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from controller_development_runs where workspace_id=w and project_key=p and project_task_key=t)
 and not exists(select 1 from project_task_runs where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from project_task_planning_requests where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from executor_run_authorities a join project_task_feature_plans f on f.workspace_id=a.workspace_id and f.project_key=a.project_key and f.plan_key=a.plan_id where f.workspace_id=w and f.project_key=p and f.task_key=t)
 and not exists(select 1 from executor_attempt_exposures a join project_task_feature_plans f on f.workspace_id=a.workspace_id and f.project_key=a.project_key and f.plan_key=a.plan_id where f.workspace_id=w and f.project_key=p and f.task_key=t)
 and not exists(select 1 from roadmap_approval_bindings where workspace_id=w and project_key=p and task_key=t)
 and not exists(select 1 from controller_owner_gate_bindings where workspace_id=w and project_key=p and task_key=t); $$;

create function epic_row_guard() returns trigger language plpgsql as $$
declare members jsonb; ts timestamptz:=date_trunc('milliseconds',clock_timestamp());
begin
 if TG_OP='DELETE' then raise exception using errcode='55000',message='Epic identity is durable.';end if;
 perform epic_lock(new.workspace_id,new.project_key,new.last_actor_id);
 if TG_OP='INSERT' then
  if new.revision<>1 or new.status<>'draft' or new.completion is not null then raise exception using errcode='23514',message='Invalid initial Epic.';end if;
  new.created_at:=ts;
 else
  if (new.workspace_id,new.project_key,new.epic_key,new.id,new.created_at) is distinct from (old.workspace_id,old.project_key,old.epic_key,old.id,old.created_at)
   or old.status in ('completed','cancelled') or new.revision<>old.revision+1 then raise exception using errcode='23514',message='Invalid Epic revision.';end if;
  ts:=greatest(ts,old.updated_at+interval '1 millisecond');
  if new.status=old.status and new.blocker_reason is distinct from old.blocker_reason then raise exception using errcode='23514',message='Epic blocker requires a transition.';end if;
  if new.status<>old.status then
   if not ((old.status='draft' and new.status in ('active','cancelled')) or (old.status='active' and new.status in ('blocked','completed','cancelled')) or (old.status='blocked' and new.status in ('active','cancelled')))
    or new.metadata<>old.metadata then raise exception using errcode='23514',message='Invalid Epic transition.';end if;
  end if;
  if new.status='completed' then
   perform t.task_key from roadmap_task_epic_memberships m join project_tasks t on t.workspace_id=m.workspace_id and t.project_key=m.project_key and t.task_key=m.task_key
    where m.workspace_id=new.workspace_id and m.project_key=new.project_key and m.epic_key=new.epic_key order by t.task_key collate "C" limit 257 for share of t;
   members:=epic_members(new.workspace_id,new.project_key,new.epic_key);
   if jsonb_array_length(members) not between 1 and 256 or exists(select 1 from jsonb_array_elements(members) x where x->>'status'<>'completed' or x->'completedAt'='null'::jsonb)
    or not epic_text(new.completion->>'statement',1000) or new.completion->>'expectedMembersFingerprint' is distinct from epic_hash(jsonb_build_array('pac.epic.members.v1',members))
    or (select count(*) from jsonb_object_keys(new.completion))<>2 then raise exception using errcode='23514',message='Epic completion unavailable.';end if;
   new.completion:=jsonb_build_object('statement',new.completion->>'statement','epicRevision',old.revision,'epicFingerprint',old.semantic_fingerprint,'members',members,'membersFingerprint',epic_hash(jsonb_build_array('pac.epic.members.v1',members)));
  elsif new.completion is not null then raise exception using errcode='23514',message='Unexpected completion.';end if;
 end if;
 new.updated_at:=ts;new.completed_at:=case when new.status='completed' then ts end;new.cancelled_at:=case when new.status='cancelled' then ts end;
 new.semantic_fingerprint:=epic_hash(jsonb_build_array('pac.epic.semantic.v1',new.workspace_id::text,epic_semantic(new)));
 if octet_length(epic_json(epic_snapshot(new)))>131072 then raise exception using errcode='23514',message='Epic snapshot exceeds bound.';end if;
 return new;
end; $$;
create trigger epic_row_guard before insert or update or delete on roadmap_epics for each row execute function epic_row_guard();
create function epic_event_insert_guard() returns trigger language plpgsql as $$
begin if pg_trigger_depth()<2 or new.transaction_id<>txid_current() then raise exception using errcode='23514',message='Epic evidence requires mutation.';end if;return new;end; $$;
create trigger epic_event_insert before insert on roadmap_epic_events for each row execute function epic_event_insert_guard();
create trigger epic_member_event_insert before insert on roadmap_epic_membership_events for each row execute function epic_event_insert_guard();
create function epic_row_event() returns trigger language plpgsql as $$
declare a uuid:=gen_random_uuid(); b jsonb; k text;
begin
 if TG_OP='INSERT' then b:=null;k:='created';else b:=epic_snapshot(old);k:=case when old.status<>new.status then 'state_changed' when old.metadata<>new.metadata then 'metadata_changed' else 'membership_changed' end;end if;
 insert into roadmap_epic_events(workspace_id,project_key,epic_key,next_revision,command_id,actor_user_id,intent_fingerprint,event_kind,before_snapshot,after_snapshot,audit_id)
 values(new.workspace_id,new.project_key,new.epic_key,new.revision,new.last_command_id,new.last_actor_id,new.intent_fingerprint,k,b,epic_snapshot(new),a);
 insert into audit_events(id,workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
 values(a,new.workspace_id,new.last_actor_id,'roadmap.epic.'||k,'roadmap_epic',new.id,jsonb_build_object('commandId',new.last_command_id,'projectId',new.project_key,'epicId',new.epic_key,'revision',new.revision,'fingerprint',new.semantic_fingerprint,'transactionId',txid_current()::text));
 return null;
end; $$;
create trigger epic_row_event after insert or update on roadmap_epics for each row execute function epic_row_event();

-- Append one task journal kind; preserve every historical kind and all 0019 meanings.
alter table roadmap_task_events drop constraint roadmap_task_events_event_kind_check;
alter table roadmap_task_events add constraint roadmap_task_events_event_kind_check check(event_kind in ('enrolled','metadata_changed','claimed','state_changed','owner_replanning','epic_membership_changed'));
create function epic_task_projection(w uuid,p text,t text) returns jsonb language sql stable as $$
 select jsonb_build_object('projectId',project_key,'taskId',task_key,'taskType',task_type,'status',status,'version',state_version,'milestoneId',milestone_key,'metadata',roadmap_metadata,'metadataFingerprint',roadmap_metadata_fingerprint,
 'dependencyIds',coalesce((select jsonb_agg(dependency_task_key order by dependency_task_key collate "C") from roadmap_task_dependencies where workspace_id=w and project_key=p and task_key=t),'[]'::jsonb),'priority',priority,'risk',risk_level)
 from project_tasks where workspace_id=w and project_key=p and task_key=t; $$;
create function epic_membership_guard() returns trigger language plpgsql as $$
declare t project_tasks; e roadmap_epics; src text; ts timestamptz:=date_trunc('milliseconds',clock_timestamp());
begin
 if TG_OP='DELETE' then raise exception using errcode='55000',message='Membership history is durable.';end if;
 perform epic_lock(new.workspace_id,new.project_key,new.last_actor_id);
 if TG_OP='UPDATE' then
  if (new.workspace_id,new.project_key,new.task_key,new.created_at) is distinct from (old.workspace_id,old.project_key,old.task_key,old.created_at) or new.membership_revision<>old.membership_revision+1 or new.epic_key is not distinct from old.epic_key then raise exception using errcode='23514',message='Invalid membership revision.';end if;
  src:=old.epic_key;ts:=greatest(ts,old.updated_at+interval '1 millisecond');
 elsif new.membership_revision<>1 or new.epic_key is null then raise exception using errcode='23514',message='Invalid initial membership.';
 else new.created_at:=ts;end if;
 for e in select * from roadmap_epics where workspace_id=new.workspace_id and project_key=new.project_key and epic_key in (src,new.epic_key) order by epic_key collate "C" for update loop
  if e.status in ('completed','cancelled') then raise exception using errcode='23514',message='Terminal membership is frozen.';end if;
 end loop;
 select * into t from project_tasks where workspace_id=new.workspace_id and project_key=new.project_key and task_key=new.task_key for update;
 if not found or t.status not in ('draft','ready') or not epic_prework(new.workspace_id,new.project_key,new.task_key) then raise exception using errcode='23514',message='Membership pre-work boundary unavailable.';end if;
 if new.task_version_before<>t.state_version then raise exception using errcode='23514',message='Membership task revision mismatch.';end if;
 new.task_status:=t.status;new.task_version_after:=t.state_version+case when t.milestone_key is null then 0 else 1 end;
 new.updated_at:=ts;
 return new;
end; $$;
create trigger epic_membership_guard before insert or update or delete on roadmap_task_epic_memberships for each row execute function epic_membership_guard();
create function epic_membership_event() returns trigger language plpgsql as $$
declare src text; a uuid:=gen_random_uuid(); b jsonb; e record; t project_tasks; before_v integer;
begin
 if TG_OP='UPDATE' then src:=old.epic_key;b:=epic_member_snapshot(old);end if;
 select * into t from project_tasks where workspace_id=new.workspace_id and project_key=new.project_key and task_key=new.task_key for update;
 before_v:=t.state_version;
 if t.milestone_key is not null then
  update project_tasks set state_version=state_version+1 where workspace_id=new.workspace_id and project_key=new.project_key and task_key=new.task_key;
  insert into roadmap_task_events(workspace_id,project_key,task_key,command_id,intent_fingerprint,previous_version,next_version,previous_status,next_status,event_kind,actor_user_id,result_task)
  values(new.workspace_id,new.project_key,new.task_key,new.last_command_id,new.intent_fingerprint,before_v,before_v+1,t.status,t.status,'epic_membership_changed',new.last_actor_id,epic_task_projection(new.workspace_id,new.project_key,new.task_key));
  insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
  values(new.workspace_id,new.last_actor_id,'roadmap.task_transition','project_task',t.id,jsonb_build_object('projectId',new.project_key,'taskId',new.task_key,'previousVersion',before_v,'nextVersion',before_v+1,'from',t.status,'to',t.status,'kind','epic_membership_changed','commandId',new.last_command_id));
 end if;
 for e in select epic_key from roadmap_epics where workspace_id=new.workspace_id and project_key=new.project_key and epic_key in (src,new.epic_key) order by epic_key collate "C" loop
  if (select count(*) from roadmap_task_epic_memberships where workspace_id=new.workspace_id and project_key=new.project_key and epic_key=e.epic_key)>256 then raise exception using errcode='23514',message='Epic member bound exceeded.';end if;
  update roadmap_epics set revision=revision+1,last_command_id=new.last_command_id,last_actor_id=new.last_actor_id,intent_fingerprint=new.intent_fingerprint where workspace_id=new.workspace_id and project_key=new.project_key and epic_key=e.epic_key;
 end loop;
 insert into roadmap_epic_membership_events(workspace_id,project_key,task_key,next_membership_revision,command_id,actor_user_id,intent_fingerprint,before_snapshot,after_snapshot,audit_id,source_epic_key,destination_epic_key,source_epic_revision,destination_epic_revision)
 values(new.workspace_id,new.project_key,new.task_key,new.membership_revision,new.last_command_id,new.last_actor_id,new.intent_fingerprint,b,epic_member_snapshot(new),a,src,new.epic_key,
 (select revision from roadmap_epics where workspace_id=new.workspace_id and project_key=new.project_key and epic_key=src),
 (select revision from roadmap_epics where workspace_id=new.workspace_id and project_key=new.project_key and epic_key=new.epic_key));
 insert into audit_events(id,workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
 values(a,new.workspace_id,new.last_actor_id,'roadmap.epic_membership.changed','project_task',t.id,jsonb_build_object('commandId',new.last_command_id,'projectId',new.project_key,'taskId',new.task_key,'revision',new.membership_revision,'fingerprint',epic_hash(epic_member_snapshot(new)),'transactionId',txid_current()::text));
 return null;
end; $$;
create trigger epic_membership_event after insert or update on roadmap_task_epic_memberships for each row execute function epic_membership_event();
create function epic_completed_task_guard() returns trigger language plpgsql as $$
declare s text;
begin
 if TG_OP='UPDATE' and new.id is distinct from old.id and exists(select 1 from roadmap_task_epic_memberships where workspace_id=old.workspace_id and project_key=old.project_key and task_key=old.task_key) then raise exception using errcode='23514',message='Epic task audit identity is immutable.';end if;
 for s in select e.status from roadmap_task_epic_memberships m join roadmap_epics e on e.workspace_id=m.workspace_id and e.project_key=m.project_key and e.epic_key=m.epic_key
 where m.workspace_id=old.workspace_id and m.project_key=old.project_key and m.task_key=old.task_key for share of e loop
  if s='completed' or TG_OP='DELETE' then raise exception using errcode='23514',message='Terminal Epic task evidence is frozen.';end if;
 end loop;
 if TG_OP='DELETE' then return old;else return new;end if;
end; $$;
create trigger epic_completed_task_guard before update or delete on project_tasks for each row execute function epic_completed_task_guard();

create function epic_payload(w uuid,c text,a uuid,o text,i jsonb) returns jsonb language sql stable as $$
 select jsonb_build_object('actorId',a::text,'operation',o,'intent',i,'epics',
 coalesce((select jsonb_agg(jsonb_build_object('epicId',epic_key,'previousRevision',coalesce((before_snapshot->>'revision')::integer,0),'revision',next_revision,'beforeFingerprint',before_snapshot->'fingerprint','fingerprint',after_snapshot->'fingerprint','status',after_snapshot->'status') order by epic_key collate "C") from roadmap_epic_events where workspace_id=w and command_id=c),'[]'::jsonb),
 'membership',(select after_snapshot from roadmap_epic_membership_events where workspace_id=w and command_id=c)); $$;
create function epic_result(v jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('kind','pac.epic.command.v1','status','applied','operation',v->'operation','projectId',v->'intent'->'projectId','epics',
 coalesce((select jsonb_agg(jsonb_build_object('epicId',x->'epicId','revision',x->'revision') order by x->>'epicId' collate "C") from jsonb_array_elements(v->'epics') x),'[]'::jsonb),
 'membership',v->'membership','semanticEvidenceFingerprint',epic_hash(jsonb_build_array('pac.epic.evidence.v1',v))); $$;
create function epic_audit_ids(w uuid,c text) returns uuid[] language sql stable as $$
 select coalesce(array_agg(id order by id),'{}'::uuid[]) from audit_events where workspace_id=w and metadata->>'commandId'=c
 and (event_type ~ '^roadmap[.]epic[._]' or event_type='roadmap.task_transition' and metadata->>'kind'='epic_membership_changed'); $$;

create function epic_validate_command(w uuid,c text) returns void language plpgsql as $$
declare d roadmap_epic_command_evidence; r roadmap_owner_commands; e roadmap_epic_events; m roadmap_epic_membership_events;
 n integer; mc integer; expected jsonb; payload jsonb; fp text; a audit_events; src text; dst text; task_event roadmap_task_events;
begin
 select * into d from roadmap_epic_command_evidence where workspace_id=w and command_id=c;
 if not found then raise exception using errcode='23514',message='Epic command evidence missing.';end if;
 select * into r from roadmap_owner_commands where workspace_id=w and command_id=c;
 fp:=epic_hash(jsonb_build_array('pac.epic.intent.v1',w::text,d.actor_user_id::text,d.operation,d.intent));
 if not found or fp<>d.intent_fingerprint or r.intent_fingerprint<>fp or d.intent->>'projectId' is distinct from d.project_key or d.intent->>'commandId' is distinct from c then raise exception using errcode='23514',message='Epic command intent mismatch.';end if;
 select count(*) into n from roadmap_epic_events where workspace_id=w and command_id=c;
 select count(*) into mc from roadmap_epic_membership_events where workspace_id=w and command_id=c;
 if d.operation='changeTaskEpicMembership' then
  if mc<>1 or n not between 1 and 2 then raise exception using errcode='23514',message='Epic membership evidence count mismatch.';end if;
  select * into m from roadmap_epic_membership_events where workspace_id=w and command_id=c;
  src:=m.before_snapshot->>'epicId';dst:=m.after_snapshot->>'epicId';
  if m.source_epic_key is distinct from src or m.destination_epic_key is distinct from dst
   or m.source_epic_revision is distinct from (select next_revision from roadmap_epic_events where workspace_id=w and command_id=c and epic_key=src)
   or m.destination_epic_revision is distinct from (select next_revision from roadmap_epic_events where workspace_id=w and command_id=c and epic_key=dst)
  then raise exception using errcode='23514',message='Epic membership event references mismatch.';end if;
  if src is not distinct from dst or (select count(distinct k) from unnest(array[src,dst]) k)<>n then raise exception using errcode='23514',message='Epic membership endpoints mismatch.';end if;
  expected:=jsonb_build_object('commandId',c,'projectId',d.project_key,'taskId',m.task_key,'sourceEpicId',src,'destinationEpicId',dst,
   'expectedMembershipRevision',coalesce((m.before_snapshot->>'revision')::integer,0),'expectedTaskVersion',m.after_snapshot->'taskVersionBefore',
   'expectedSourceRevision',(select before_snapshot->'revision' from roadmap_epic_events where workspace_id=w and command_id=c and epic_key=src),
   'expectedDestinationRevision',(select before_snapshot->'revision' from roadmap_epic_events where workspace_id=w and command_id=c and epic_key=dst));
  if m.next_membership_revision<>coalesce((m.before_snapshot->>'revision')::integer,0)+1 or m.after_snapshot->>'taskStatus' not in ('draft','ready') then raise exception using errcode='23514',message='Epic membership chain mismatch.';end if;
  if (m.after_snapshot->>'taskVersionAfter')::integer=(m.after_snapshot->>'taskVersionBefore')::integer+1 then
   select * into task_event from roadmap_task_events where workspace_id=w and command_id=c;
   if not found or task_event.project_key<>d.project_key or task_event.task_key<>m.task_key or task_event.event_kind<>'epic_membership_changed'
    or task_event.transaction_id<>d.transaction_id or task_event.actor_user_id<>d.actor_user_id or task_event.intent_fingerprint<>fp
    or task_event.previous_version<>(m.after_snapshot->>'taskVersionBefore')::integer or task_event.next_version<>(m.after_snapshot->>'taskVersionAfter')::integer
    or task_event.previous_status<>m.after_snapshot->>'taskStatus' or task_event.next_status<>task_event.previous_status
    or task_event.result_task->>'version'<>task_event.next_version::text or task_event.result_task->>'status'<>task_event.next_status
   then raise exception using errcode='23514',message='Epic task journal bridge missing.';end if;
   if (select count(*) from audit_events where workspace_id=w and event_type='roadmap.task_transition' and metadata->>'kind'='epic_membership_changed' and metadata->>'commandId'=c)<>1 then raise exception using errcode='23514',message='Epic task audit bridge missing.';end if;
   select * into a from audit_events where workspace_id=w and event_type='roadmap.task_transition' and metadata->>'kind'='epic_membership_changed' and metadata->>'commandId'=c;
   if a.actor_user_id<>d.actor_user_id or a.entity_type<>'project_task' or a.entity_id is distinct from (select id from project_tasks where workspace_id=w and project_key=d.project_key and task_key=m.task_key)
    or a.metadata<>jsonb_build_object('projectId',d.project_key,'taskId',m.task_key,'previousVersion',task_event.previous_version,'nextVersion',task_event.next_version,'from',task_event.previous_status,'to',task_event.next_status,'kind','epic_membership_changed','commandId',c)
   then raise exception using errcode='23514',message='Epic task audit contradiction.';end if;
  elsif (m.after_snapshot->>'taskVersionBefore')::integer<>0 or (m.after_snapshot->>'taskVersionAfter')::integer<>0
   or exists(select 1 from roadmap_task_events where workspace_id=w and command_id=c)
   or exists(select 1 from audit_events where workspace_id=w and metadata->>'commandId'=c and metadata->>'kind'='epic_membership_changed')
   then raise exception using errcode='23514',message='Manual Epic task revision mismatch.';
  end if;
  if m.project_key<>d.project_key or m.actor_user_id<>d.actor_user_id or m.intent_fingerprint<>fp or m.transaction_id<>d.transaction_id then raise exception using errcode='23514',message='Epic membership command mismatch.';end if;
  select * into a from audit_events where workspace_id=w and id=m.audit_id;
  if not found or a.actor_user_id<>d.actor_user_id or a.event_type<>'roadmap.epic_membership.changed' or a.entity_type<>'project_task'
   or a.entity_id is distinct from (select id from project_tasks where workspace_id=w and project_key=d.project_key and task_key=m.task_key)
   or a.metadata<>jsonb_build_object('commandId',c,'projectId',d.project_key,'taskId',m.task_key,'revision',m.next_membership_revision,'fingerprint',epic_hash(m.after_snapshot),'transactionId',d.transaction_id::text)
  then raise exception using errcode='23514',message='Epic membership audit mismatch.';end if;
 else
  if mc<>0 or n<>1 then raise exception using errcode='23514',message='Epic command event count mismatch.';end if;
  select * into e from roadmap_epic_events where workspace_id=w and command_id=c;
  expected:=jsonb_build_object('commandId',c,'projectId',d.project_key,'epicId',e.epic_key);
  case d.operation
   when 'createEpic' then
    if e.event_kind<>'created' or e.before_snapshot is not null or e.next_revision<>1 or e.after_snapshot->>'status'<>'draft' then raise exception using errcode='23514',message='Epic creation mismatch.';end if;
    expected:=expected||jsonb_build_object('metadata',e.after_snapshot->'metadata');
   when 'editEpicMetadata' then
    if e.event_kind<>'metadata_changed' or e.before_snapshot->'metadata'=e.after_snapshot->'metadata'
     or (e.before_snapshot-array['metadata','revision','fingerprint','updatedAt'])<>(e.after_snapshot-array['metadata','revision','fingerprint','updatedAt']) then raise exception using errcode='23514',message='Epic metadata mismatch.';end if;
    expected:=expected||jsonb_build_object('expectedEpicRevision',e.before_snapshot->'revision','metadata',e.after_snapshot->'metadata','reason',d.intent->'reason');
   when 'transitionEpic' then
    if e.event_kind<>'state_changed' or e.before_snapshot->>'status'=e.after_snapshot->>'status' then raise exception using errcode='23514',message='Epic transition mismatch.';end if;
    expected:=expected||jsonb_build_object('expectedEpicRevision',e.before_snapshot->'revision','expectedEpicFingerprint',e.before_snapshot->'fingerprint','nextStatus',e.after_snapshot->'status','reason',d.intent->'reason',
     'attestation',case when e.after_snapshot->>'status'='completed' then e.after_snapshot->'completion'->'statement' else 'null'::jsonb end,
     'expectedMembersFingerprint',case when e.after_snapshot->>'status'='completed' then e.after_snapshot->'completion'->'membersFingerprint' else 'null'::jsonb end);
   else raise exception using errcode='23514',message='Unknown Epic operation.';
  end case;
  if d.operation<>'createEpic' and (jsonb_typeof(d.intent->'reason') is distinct from 'string' or not epic_text(d.intent->>'reason',1000)) then raise exception using errcode='23514',message='Epic reason missing.';end if;
  if d.operation='transitionEpic' and e.after_snapshot->>'status'='blocked' and e.after_snapshot->>'blockerReason' is distinct from d.intent->>'reason' then raise exception using errcode='23514',message='Epic blocker mismatch.';end if;
 end if;
 if d.intent<>expected then raise exception using errcode='23514',message='Epic canonical intent mismatch.';end if;
 for e in select * from roadmap_epic_events where workspace_id=w and command_id=c loop
  if e.project_key<>d.project_key or e.actor_user_id<>d.actor_user_id or e.intent_fingerprint<>fp or e.transaction_id<>d.transaction_id
   or e.next_revision<>coalesce((e.before_snapshot->>'revision')::integer,0)+1
   or d.operation='changeTaskEpicMembership' and (e.event_kind<>'membership_changed' or e.epic_key not in (src,dst) or (e.before_snapshot-array['revision','fingerprint','updatedAt'])<>(e.after_snapshot-array['revision','fingerprint','updatedAt']))
  then raise exception using errcode='23514',message='Epic event command mismatch.';end if;
  select * into a from audit_events where workspace_id=w and id=e.audit_id;
  if not found or a.actor_user_id<>d.actor_user_id or a.event_type<>'roadmap.epic.'||e.event_kind or a.entity_type<>'roadmap_epic'
   or a.entity_id is distinct from (select id from roadmap_epics where workspace_id=w and project_key=d.project_key and epic_key=e.epic_key)
   or a.metadata<>jsonb_build_object('commandId',c,'projectId',d.project_key,'epicId',e.epic_key,'revision',e.next_revision,'fingerprint',e.after_snapshot->>'fingerprint','transactionId',d.transaction_id::text)
  then raise exception using errcode='23514',message='Epic audit mismatch.';end if;
 end loop;
 if (select count(*) from audit_events where workspace_id=w and metadata->>'commandId'=c and event_type ~ '^roadmap[.]epic[._]')<>n+mc then raise exception using errcode='23514',message='Epic audit count mismatch.';end if;
 payload:=epic_payload(w,c,d.actor_user_id,d.operation,d.intent);
 if d.semantic_payload<>payload or d.semantic_fingerprint<>epic_hash(jsonb_build_array('pac.epic.evidence.v1',payload)) or r.result<>epic_result(payload)
  or d.result_fingerprint<>epic_hash(jsonb_build_array('pac.epic.result.v1',r.result)) or d.audit_ids<>epic_audit_ids(w,c)
 then raise exception using errcode='23514',message='Epic command result mismatch.';end if;
end; $$;
create function epic_finish_command(w uuid,p text,c text,a uuid,o text,i jsonb) returns jsonb language plpgsql as $$
declare payload jsonb; result jsonb; fp text;
begin
 payload:=epic_payload(w,c,a,o,i);result:=epic_result(payload);fp:=epic_hash(jsonb_build_array('pac.epic.intent.v1',w::text,a::text,o,i));
 insert into roadmap_owner_commands(workspace_id,command_id,intent_fingerprint,result) values(w,c,fp,result);
 insert into roadmap_epic_command_evidence(workspace_id,project_key,command_id,actor_user_id,operation,intent,intent_fingerprint,semantic_payload,semantic_fingerprint,result_fingerprint,audit_ids)
 values(w,p,c,a,o,i,fp,payload,epic_hash(jsonb_build_array('pac.epic.evidence.v1',payload)),epic_hash(jsonb_build_array('pac.epic.result.v1',result)),epic_audit_ids(w,c));
 return result;
end; $$;
create function epic_evidence_insert_guard() returns trigger language plpgsql as $$
begin if new.transaction_id<>txid_current() then raise exception using errcode='23514',message='Epic evidence transaction mismatch.';end if;return new;end; $$;
create trigger epic_evidence_insert before insert on roadmap_epic_command_evidence for each row execute function epic_evidence_insert_guard();
create function epic_deferred_guard() returns trigger language plpgsql as $$
declare w uuid; c text;
begin
 w:=new.workspace_id;
 if TG_TABLE_NAME='roadmap_owner_commands' then
  if new.result->>'kind' is distinct from 'pac.epic.command.v1' then return null;end if;c:=new.command_id;
 elsif TG_TABLE_NAME='audit_events' then
  if not (new.event_type ~ '^roadmap[.]epic[._]' or new.event_type='roadmap.task_transition' and new.metadata->>'kind'='epic_membership_changed') then return null;end if;
  c:=new.metadata->>'commandId';
 elsif TG_TABLE_NAME='roadmap_task_events' then
  if new.event_kind<>'epic_membership_changed' then return null;end if;c:=new.command_id;
 else c:=new.command_id;end if;
 perform epic_validate_command(w,c);return null;
end; $$;
create constraint trigger epic_ledger_integrity after insert on roadmap_owner_commands deferrable initially deferred for each row execute function epic_deferred_guard();
create constraint trigger epic_audit_integrity after insert on audit_events deferrable initially deferred for each row execute function epic_deferred_guard();
create constraint trigger epic_task_bridge_integrity after insert on roadmap_task_events deferrable initially deferred for each row execute function epic_deferred_guard();
create constraint trigger epic_event_integrity after insert on roadmap_epic_events deferrable initially deferred for each row execute function epic_deferred_guard();
create constraint trigger epic_member_event_integrity after insert on roadmap_epic_membership_events deferrable initially deferred for each row execute function epic_deferred_guard();
create constraint trigger epic_command_integrity after insert on roadmap_epic_command_evidence deferrable initially deferred for each row execute function epic_deferred_guard();
create function epic_audit_guard() returns trigger language plpgsql as $$
begin
 if TG_OP<>'INSERT' and (old.event_type ~ '^roadmap[.]epic[._]' or old.event_type='roadmap.task_transition' and old.metadata->>'kind'='epic_membership_changed') then raise exception using errcode='55000',message='Epic audit is immutable.';end if;
 if TG_OP<>'DELETE' and (new.event_type ~ '^roadmap[.]epic[._]' or new.event_type='roadmap.task_transition' and new.metadata->>'kind'='epic_membership_changed') and (TG_OP<>'INSERT' or pg_trigger_depth()<2) then raise exception using errcode='23514',message='Epic audit requires mutation.';end if;
 if TG_OP='DELETE' then return old;else return new;end if;
end; $$;
create trigger epic_audit_guard before insert or update or delete on audit_events for each row execute function epic_audit_guard();
create function epic_task_event_guard() returns trigger language plpgsql as $$
begin if new.event_kind='epic_membership_changed' and pg_trigger_depth()<2 then raise exception using errcode='23514',message='Epic task event requires membership.';end if;return new;end; $$;
create trigger epic_task_event_guard before insert on roadmap_task_events for each row execute function epic_task_event_guard();
create trigger epic_events_immutable before update or delete on roadmap_epic_events for each row execute function roadmap_immutable();
create trigger epic_member_events_immutable before update or delete on roadmap_epic_membership_events for each row execute function roadmap_immutable();
create trigger epic_commands_immutable before update or delete on roadmap_epic_command_evidence for each row execute function roadmap_immutable();
-- Application roles must still lack DDL/trigger-disable authority. Bootstrap/admin owners remain outside that guarantee.
create trigger epic_no_truncate before truncate on roadmap_epics execute function roadmap_immutable();
create trigger epic_members_no_truncate before truncate on roadmap_task_epic_memberships execute function roadmap_immutable();
create trigger epic_events_no_truncate before truncate on roadmap_epic_events execute function roadmap_immutable();
create trigger epic_member_events_no_truncate before truncate on roadmap_epic_membership_events execute function roadmap_immutable();
create trigger epic_commands_no_truncate before truncate on roadmap_epic_command_evidence execute function roadmap_immutable();
commit;
