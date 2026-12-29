SET LOCAL search_path=aster;
CREATE TABLE file_contents (
  file_id uuid PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  payload bytea NOT NULL CHECK(octet_length(payload) BETWEEN 1 AND 5242880)
);
