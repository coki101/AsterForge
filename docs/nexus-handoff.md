# Inicio 5/7
Consumir GET /api/v1/security/assessment/:mint y /eligibility en NEXUS antes de evaluar una estrategia. Rechazar caducados, incompletos y alertas críticas. GET /api/v1/security/policies/nexus incluye filtros iniciales independientes de la puntuación (83, 250000 USD, 5000000 USD, 50000 USD, 0,30, autoridades revocadas). Personalizar por etapa en NEXUS. No automatizar decisiones. GENESIS y HELIOS disponen de campos de revisión, sin operaciones sobre fondos ni recompensas.

En 1.2 ambas rutas devuelven el mismo contrato con reportId, evaluatedAt, expiresAt, methodologyVersion, score, coverage, confidence, criticalFlags, dataAvailability, missing, exclusionReasons y executionPolicy. Exigir además del umbral una respuesta actual, correspondiente al mint consultado, sin ausencias críticas y con estado ELIGIBLE. Un error de red o 503 impide la evaluación. Los informes antiguos conservan su versión.

5/7 consume la evaluación vigente mediante el módulo compartido y el último informe de cada mint. El scanner prioriza un refresco por ciclo. Las consultas públicas de la terminal no implican aceptación. La siguiente integración se describe en genesis-handoff.md.
