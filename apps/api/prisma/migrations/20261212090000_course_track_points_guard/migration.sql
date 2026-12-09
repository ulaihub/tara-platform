-- Trajet des courses : un point enregistré ne se modifie jamais (preuve en cas de litige).
-- Le seul retrait de droit à tara_app ne valait pas pour le propriétaire de la table
-- (compte des migrations, Docker local) : ce déclencheur vaut pour tous les comptes.
-- L'effacement ligne par ligne reste permis : purge à la fin de la conservation.
CREATE OR REPLACE FUNCTION tara_forbid_track_point_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Points de trajet non modifiables : % interdit', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER course_track_points_no_update
  BEFORE UPDATE ON "course_track_points"
  FOR EACH ROW EXECUTE FUNCTION tara_forbid_track_point_change();
CREATE TRIGGER course_track_points_no_truncate
  BEFORE TRUNCATE ON "course_track_points"
  FOR EACH STATEMENT EXECUTE FUNCTION tara_forbid_track_point_change();
