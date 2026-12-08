-- R2 (règle du porteur, 08/12) : l'argent mis de côté du livreur lui est rendu dès que la
-- course n'est plus à lui. Réparation unique des montants restés bloqués avant la correction.

-- 1. Courses finies pour le livreur (livrée, rendue, annulée, au bureau, non réclamée),
--    revenues à la recherche d'un livreur, ou dont le retour a été choisi après un échec.
UPDATE rider_balance_holds h
   SET released_at = now()
  FROM orders o
 WHERE o.id = h.order_id
   AND h.released_at IS NULL
   AND (o.status IN ('DELIVERED', 'RETURNED', 'CANCELLED', 'HELD_AT_OFFICE', 'UNCLAIMED',
                     'CREATED', 'SEARCHING_RIDER')
        OR o.rider_id IS DISTINCT FROM h.rider_id
        OR (o.status = 'DELIVERY_FAILED' AND o.failure_decision IN ('RETURN', 'OFFICE')));

-- 2. Colis enlevé, frais payés en espèces par l'expéditeur : déjà pris sur le solde à
--    l'enlèvement, ils ne restent pas mis de côté une seconde fois (décision du 08/12).
UPDATE rider_balance_holds h
   SET released_at = now()
  FROM orders o
 WHERE o.id = h.order_id
   AND h.released_at IS NULL
   AND o.status IN ('PICKED_UP', 'IN_DELIVERY', 'DELIVERY_FAILED')
   AND o.fee_payer = 'SENDER' AND o.fee_payment_method = 'CASH'
   AND h.amount <= o.total_price;

UPDATE rider_balance_holds h
   SET amount = h.amount - o.total_price
  FROM orders o
 WHERE o.id = h.order_id
   AND h.released_at IS NULL
   AND o.status IN ('PICKED_UP', 'IN_DELIVERY', 'DELIVERY_FAILED')
   AND o.fee_payer = 'SENDER' AND o.fee_payment_method = 'CASH'
   AND h.amount > o.total_price;
