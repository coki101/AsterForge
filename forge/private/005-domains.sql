SET LOCAL search_path=aster;
ALTER TABLE transactions ADD UNIQUE(owner,id,network);
ALTER TABLE records ADD FOREIGN KEY(owner,tx,network) REFERENCES transactions(owner,id,network);
ALTER TABLE records ADD CHECK (kind IN (
  'agent_memory',
  'agent_configurations',
  'agent_artifacts',
  'agent_permissions',
  'agent_dependencies',
  'conversation_contexts',
  'notification_preferences',
  'usage_limits',
  'feature_flags',
  'ideas',
  'project_versions',
  'project_research',
  'project_sources',
  'project_scores',
  'project_milestones',
  'project_roadmaps',
  'project_assets',
  'project_documents',
  'project_followers',
  'project_votes',
  'project_comments',
  'project_waitlists',
  'collaboration_requests',
  'community_rounds',
  'community_entries',
  'workspaces',
  'workspace_members',
  'repositories',
  'repository_connections',
  'development_tasks',
  'builds',
  'deployments',
  'workspace_artifacts',
  'workspace_versions',
  'security_reports',
  'risk_assessments',
  'risk_flags',
  'token_authorities',
  'holder_snapshots',
  'wallet_clusters',
  'development_evidence',
  'project_verifications',
  'market_tokens',
  'market_pairs',
  'market_snapshots',
  'watchlists',
  'watchlist_items',
  'trading_strategies',
  'trading_signals',
  'trading_orders',
  'trading_positions',
  'trading_history',
  'price_alerts',
  'tracked_wallets',
  'launches',
  'launch_configurations',
  'token_metadata',
  'token_allocations',
  'bonding_curves',
  'liquidity_pools',
  'launch_migrations',
  'creator_profiles',
  'creator_fees',
  'vesting_schedules',
  'staking_pools',
  'staking_positions',
  'staking_transactions',
  'reward_pools',
  'reward_distributions',
  'reward_snapshots',
  'reward_allocations',
  'reward_claims',
  'reward_vesting',
  'mining_preferences',
  'blockchain_events',
  'token_balances',
  'platform_fees',
  'fee_distributions',
  'ledger_entries'
));
ALTER TABLE records ADD CHECK (kind NOT IN ('ledger_entries','platform_fees','fee_distributions','token_balances','trading_positions','reward_allocations','staking_positions') OR amount IS NOT NULL);
CREATE TABLE audit_logs(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner uuid NOT NULL REFERENCES users,action text NOT NULL,resource uuid,created timestamptz NOT NULL DEFAULT now());
CREATE INDEX audit_owner ON audit_logs(owner,id);
CREATE FUNCTION trace_change() RETURNS trigger LANGUAGE plpgsql SET search_path=aster AS $$
BEGIN
 INSERT INTO audit_logs(owner,action,resource) VALUES(
 CASE WHEN TG_TABLE_NAME='users' THEN (to_jsonb(NEW)->>'id')::uuid ELSE (to_jsonb(COALESCE(NEW,OLD))->>'owner')::uuid END,
 TG_TABLE_NAME||'.'||TG_OP,(to_jsonb(COALESCE(NEW,OLD))->>'id')::uuid);
 RETURN NULL;
END $$;
CREATE TRIGGER roles_changed AFTER UPDATE OF roles ON users FOR EACH ROW EXECUTE FUNCTION trace_change();
CREATE TRIGGER credentials_changed AFTER INSERT OR UPDATE OR DELETE ON credentials FOR EACH ROW EXECUTE FUNCTION trace_change();
CREATE TRIGGER devices_changed AFTER INSERT OR DELETE ON sessions FOR EACH ROW EXECUTE FUNCTION trace_change();
CREATE TRIGGER steps_changed AFTER INSERT OR UPDATE OF status ON tasks FOR EACH ROW EXECUTE FUNCTION trace_change();
