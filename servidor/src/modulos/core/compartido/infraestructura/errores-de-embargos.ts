/** Lo que rechazan los disparadores de los embargos (`AR010`): el mensaje de la base es la clave. */
export const PROTECCIONES_DE_EMBARGOS: Readonly<Record<string, string>> = {
  devolucion_sin_autorizar: 'Lo retenido de un embargo solo se devuelve con la devolución autorizada por otra persona.',
  devuelve_otra_persona: 'Quien autorizó la devolución no la registra ni la paga.',
  devolucion_sin_cheque: 'La devolución de un embargo no sale por cheque: use una transferencia o la próxima planilla.',
  devolucion_excede_lo_autorizado: 'El monto pasa de la devolución autorizada.',
  autorizacion_desactualizada:
    'Lo que se puede devolver cambió desde que se autorizó: retire la solicitud y pida otra.',
  devolucion_con_fecha_anterior:
    'La devolución no puede tener una fecha anterior a lo que devuelve ni al día en que se autorizó.',
  // Neutro a propósito: aprobar una planilla no exige ver embargos.
  planilla_con_descuentos_por_revisar: 'Hay descuentos por revisar; pida a quien los administra.',
  autoriza_otra_persona: 'Lo resuelve otra persona: no quien lo pidió ni quien registró lo que se autoriza.',
  solo_retira_quien_solicito: 'Solo quien hizo la solicitud la retira.',
  autorizacion_ya_resuelta: 'La solicitud ya se resolvió.',
  autorizacion_que_no_se_quita: 'Esa autorización ya se usó o ya no está vigente.',
  resolucion_no_se_reescribe: 'La resolución ya está anulada y no cambia.',
  resolucion_la_anula_otra_persona: 'Una orden de no pagar la anula otra persona.',
  resolucion_en_uso: 'Una solicitud usa esta resolución: no se puede anular.',
  resolucion_de_otra_orden: 'La resolución no nombra esta orden o está anulada.',
  cambio_sin_autorizar: 'Este cambio de un descuento necesita la autorización de otra persona.',
  alta_anterior_sin_solicitar: 'Esta fecha necesita la confirmación de otra persona.',
  embargo_sin_orden: 'Todo embargo lleva los datos de su oficio.',
  orden_incompleta: 'Faltan datos del oficio del embargo.',
  datos_de_alimentos_no_concuerdan: 'Lo que dice de los alimentos no concuerda con la clase o con los atrasos.',
  datos_de_alimentos_sin_autorizar:
    'Hay dinero de otro embargo sin entregar: cambiar lo que dicen estos alimentos necesita la autorización de otra persona. Pídalo con «Corregir datos de la orden».',
  entrega_sin_autorizar: 'La orden ya se aplicó: cambiar a quién se entrega necesita la autorización de otra persona.',
  autoria_de_embargo_fija: 'En un embargo no cambian la persona, la clase ni quién lo registró.',
  reintegro_excede_lo_retenido: 'El reintegro pasa de lo retenido que todavía no se ha entregado.',
};
