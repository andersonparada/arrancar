/** Funciones `security definer` de Factura electrónica; la regla para agregar una está en `ejecucion-de-funciones.ts`. */
export const DE_LA_APLICACION_DE_FACTURACION_FEL: readonly string[] = [
  // Leen o limpian lo que ninguna política deja ver: exigen la empresa de la transacción y la toma vigente.
  'facturacion_fel.leer_contenido(uuid,uuid)',
  'facturacion_fel.leer_respuesta(uuid,uuid)',
  'facturacion_fel.documento_rechazado_por_la_sat(uuid)',
  'facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid)',
  'facturacion_fel.liberar_respuestas(uuid,uuid)',
  'facturacion_fel.notas_rechazadas_sin_decidir(uuid)',
  // El trabajador atiende a todas las empresas: solo devuelven identificadores o una cantidad.
  'facturacion_fel.tomar_solicitudes(integer,integer,integer,text[])',
  'facturacion_fel.vencer_tomas()',
];
