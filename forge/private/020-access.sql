SET LOCAL search_path=aster;
SET LOCAL lock_timeout='3s';
ALTER TABLE users DROP CONSTRAINT users_roles_check,
 ADD CONSTRAINT users_roles_check CHECK(roles <@ ARRAY['User','Creator','Contributor','Moderator','Administrator','System','Operator','Developer','Analyst','Member','Viewer']);
ALTER TABLE organization_members DROP CONSTRAINT organization_members_role_check,
 ADD CONSTRAINT organization_members_role_check CHECK(role IN ('Admin','Editor','Viewer','Moderator','Manager','Developer','Contributor'));
CREATE TABLE teams(
 org uuid REFERENCES organizations ON DELETE CASCADE,
 id uuid DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 PRIMARY KEY(org,id), UNIQUE(org,name)
);
CREATE TABLE team_members(
 org uuid, team uuid, member uuid, PRIMARY KEY(org,team,member),
 FOREIGN KEY(org,team) REFERENCES teams ON DELETE CASCADE,
 FOREIGN KEY(org,member) REFERENCES organization_members ON DELETE CASCADE
);
CREATE INDEX team_members_by_user ON team_members(org,member);
CREATE TABLE team_editors(
 org uuid, team uuid, project uuid, PRIMARY KEY(org,team,project),
 FOREIGN KEY(org,team) REFERENCES teams ON DELETE CASCADE,
 FOREIGN KEY(org,project) REFERENCES organization_projects ON DELETE CASCADE
);
GRANT SELECT,INSERT,DELETE ON teams,team_members,team_editors TO aster_web;
