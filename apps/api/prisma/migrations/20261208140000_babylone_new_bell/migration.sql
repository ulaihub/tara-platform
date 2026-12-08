-- Quartiers (décision du porteur, 08/12) : « Babylone », inconnu des gens, est rattaché à New Bell.
-- New Bell reprend sa surface ; Babylone n'est plus proposé (gardé, inactif, pour l'historique).
UPDATE zones nb
   SET area = ST_Multi(ST_Union(nb.area::geometry, b.area::geometry))::geography,
       updated_at = now()
  FROM zones b
 WHERE nb.city = 'Douala' AND nb.kind = 'NEIGHBORHOOD' AND nb.name = 'New Bell'
   AND b.city = 'Douala' AND b.kind = 'NEIGHBORHOOD' AND b.name = 'Babylone' AND b.active;

UPDATE zones SET active = false, updated_at = now()
 WHERE city = 'Douala' AND kind = 'NEIGHBORHOOD' AND name = 'Babylone';
