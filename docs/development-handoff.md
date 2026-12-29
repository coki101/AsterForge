# Desarrollo desde THE FORGE

Transferir crea una especificación con campos, evaluación y fuentes guardadas. Start Building abre /app/studio/:project, con una conversación propia. Actualizar desde Settings sustituye el plan y el contexto con la última entrega sin tocar el código. Los eventos studio.version registran los cambios. La revisión de código es independiente de la revisión de investigación.

El modelo propone texto y el propietario revisa las diferencias antes de guardar. El agente remoto solo se ofrece con un servidor configurado y aprobación del envío. El worker usa ConversationClient y FileClient de OpenHands 1.73.1 con la conversación del contenedor. Hasta 40 archivos de entrada y 15 rutas adicionales declaradas por el agente. No se aplican eliminaciones remotas automáticamente.

La exportación ZIP incluye los archivos del editor. La importación de GitHub omite binarios y rutas ocultas. La escritura crea una rama nueva sin borrar archivos del destino. La publicación sirve una copia del HTML con estilos y scripts locales dentro de un marco aislado. No introducir secretos.

En Deploy se puede compilar una entrada JS o TS que use módulos locales. El botón de publicación sirve el HTML resultante y habilita la API asíncrona de PostgreSQL en el marco publicado. Las llamadas disponibles son await asterDB.put("clave", objeto), await asterDB.get("clave") y await asterDB.remove("clave"). Los datos pertenecen al navegador visitante, no se comparten entre navegadores y se pierden al despublicar. Revisar la procedencia de la aplicación antes de introducir datos.
