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
  resolucion_la_anula_otra_persona:
    'Usted registró esta resolución y todavía hay dinero retenido. Si se anotó mal, debe anularla otra persona con permiso. Si el juzgado cambió lo que ordenó, no la anule: registre la nueva.',
  resolucion_sustenta_un_cierre:
    'Con esta resolución se terminó la orden, así que no se puede anular. Si la orden sigue vigente, regístrela de nuevo con la fecha en que se recibió la original.',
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
  autoria_de_embargo_fija:
    'En un embargo no cambian la persona ni quién lo registró, y la clase solo con autorización.',
  // Corregir la clase de una orden aplicada (PL-EMB-2c). No nombran la otra orden.
  clase_con_otra_orden:
    'Esta persona tiene otra orden que contó en esas planillas. No la cambie ni la cierre por error: deje el dinero guardado y consulte a su abogado.',
  clase_de_orden_encadenada: 'La orden continúa a otra o tiene una que la continúa: su clase no se corrige.',
  clase_con_devolucion:
    'Hay una devolución al trabajador sin terminar. Retírela o quítele la autorización antes de corregir.',
  clase_con_otra_solicitud:
    'Esta orden tiene otro cambio por autorizar (a quién se entrega, lo que pide, su clase o terminarla por error). Resuélvalo o retírelo antes.',
  clase_ya_corregida:
    'La clase de esta orden ya se corrigió. Para cambiarla otra vez, registre la aclaración del juzgado y elíjala.',
  devolucion_con_clase_pendiente:
    'La clase de esta orden está por autorizar: resuélvalo antes de pedir una devolución.',
  fijo_a_quien_recibe: 'Usted puso a quién se entrega este dinero: el cambio de clase lo autoriza otra persona.',
  anula_devolucion_otra_persona: 'Usted registró o pagó esta devolución en efectivo: la anula otra persona.',
  reintegro_excede_lo_retenido: 'El reintegro pasa de lo retenido que todavía no se ha entregado.',
  // Terminar la orden (§43.16).
  resolucion_requerida:
    'Para terminar un embargo, registre y elija la resolución del juzgado que manda dejar de retener. No basta lo que digan el trabajador o el acreedor, ni que la deuda parezca pagada. Si la orden se registró por error, use la opción de error de registro.',
  terminacion_ya_pendiente: 'Esta orden ya tiene otra terminación pendiente: resuélvala o retírela antes.',
  error_solo_en_orden_aplicada: 'Terminar por error de registro es solo para una orden vigente que ya se aplicó.',
  // Liberar y devolver.
  receptor_sin_autor: 'No consta quién puso a quién se entrega: vuelva a guardar la entrega antes de autorizar.',
  fijo_el_receptor: 'Usted puso a quién se entrega este dinero: la liberación la autoriza otra persona.',
  linea_sin_aprobar: 'Solo se libera lo retenido en una planilla aprobada.',
  entrega_no_lo_dice:
    'El oficio no dice a quién entregar. Se sigue reteniendo, pero no se puede pagar. Pida al juzgado que lo aclare y anote su respuesta.',
  liberacion_tras_el_cese:
    'Este dinero se retuvo después de que la orden dejó de regir. Para entregarlo hace falta una comunicación del juzgado, recibida ese día o después, que mande entregarlo. Anótela como «Dice qué hacer con lo retenido».',
  resolucion_no_favorece:
    'Con esta resolución no se puede liberar lo retenido para esta orden. Revise qué ordena, qué órdenes nombra y cuándo se recibió. Si se anotó mal, regístrela de nuevo; si no es clara, pida aclaración al juzgado.',
  liberacion_excede_la_linea: 'Lo que se pide liberar pasa de lo que está en disputa en esa línea.',
  orden_por_error:
    'Esta orden se terminó, o se pidió terminar, por error de registro. Lo ya retenido no se entrega ni se devuelve todavía.',
  falta_revisar_el_documento: 'Confirme que revisó el documento antes de autorizar.',
  entrega_sin_resolucion:
    'Elija la resolución que dice a quién entregar. Si el oficio ya lo decía y se anotó mal, explíquelo en el motivo: quien autorice debe revisar el oficio.',
  liberacion_ya_no_sirve: 'Cambió a quién se entrega desde que se autorizó la liberación: pida una nueva.',
  // Pagar las retenciones.
  pago_nace_vigente: 'Un pago nuevo se registra vigente.',
  pago_no_se_reescribe: 'Un pago registrado no se cambia: anúlelo y registre otro.',
  pago_ya_registrado: 'Ese pago ya está registrado: no se le agregan líneas.',
  renglones_no_concuerdan: 'Lo que se paga no concuerda con las líneas de las planillas.',
  entrega_distinta_de_la_orden: 'Lo que dice la orden sobre la entrega cambió: revise y vuelva a preparar el pago.',
  anula_otra_persona: 'Usted registró este pago de dinero liberado: lo anula otra persona.',
  paga_quien_libero: 'Usted autorizó esta liberación: el pago lo registra otra persona.',
  separacion_no_corresponde: 'Lo que consta de quien paga cambió: revise y vuelva a preparar el pago.',
  paga_otra_persona: 'Esta parte la paga otra persona: usted ya intervino en ella.',
  excepcion_aparte:
    'Una parte de este pago necesita una excepción con motivo y la otra ya la autorizó otra persona. Páguelas por separado.',
  pago_excede_lo_libre: 'El pago pasa de lo que no está en disputa.',
  ya_no_esta_en_disputa: 'Parte de ese dinero ya no está en disputa: revise y vuelva a preparar el pago.',
  pago_excede_la_linea: 'El pago pasa de lo retenido en esa línea.',
  pago_excede_lo_liberado: 'El pago pasa de lo liberado.',
  pago_excede_lo_retenido: 'El pago pasa de lo retenido que todavía no se ha entregado.',
  destino_no_deja_pagar: 'La resolución que rige no permite pagar este dinero.',
  orden_de_no_pagar: 'Hay una orden del juzgado de no pagar.',
  pago_de_lo_devuelto: 'Ese dinero ya se devolvió al trabajador.',
  pago_con_fecha_invalida: 'La fecha del pago no puede ser futura ni anterior a lo que paga.',
  reintegro_con_fecha_anterior: 'El reintegro no puede tener esa fecha: parte de lo retenido ya se entregó después.',
  // Devolver lo retenido al trabajador.
  devolucion_con_no_pagar: 'Hay una orden del juzgado de no pagar: lo retenido no se devuelve sin otra resolución.',
  devolucion_de_varios_beneficiarios: 'Cada solicitud devuelve dinero de un solo beneficiario.',
  devolucion_en_un_solo_pago: 'Lo autorizado se devuelve completo, en un solo pago.',
  devolucion_excede_lo_devolvible: 'Ya no se puede devolver todo eso de esas líneas: revise y vuelva a pedirlo.',
  devolucion_sin_su_causa: 'La causa que se eligió no corresponde a lo que consta de la orden.',
  devolucion_sin_sus_lineas: 'Lo que se pide devolver no concuerda con las líneas de las planillas.',
  efectivo_solo_de_embargo: 'Solo lo retenido de un embargo se devuelve en efectivo.',
  resolucion_no_permite_devolver:
    'Solo se devuelve con una resolución que ordene devolver y sin otra posterior que mande entregar o no pagar.',
  // Pasar lo retenido a otra orden.
  reasignacion_no_corresponde:
    'Este caso todavía no se puede pasar a otra orden. El dinero sigue retenido; pida instrucciones al juzgado.',
  reasignacion_excede_la_linea: 'Lo que se pide pasar no cabe en lo que queda de esa línea.',
  reasignacion_ya_no_sirve:
    'Cambió la resolución o a quién se entrega desde que se autorizó el traslado: quítelo y pida otro.',
  continuacion_invalida: 'Primero termine la orden anterior con la resolución que la cambió.',
  autorizacion_de_orden_anulada: 'La orden está anulada: retire o rechace la solicitud.',
  recepcion_de_cadena:
    'Esta orden continúa a otra, o la continúan: la fecha en que se recibió no se corrige. Consulte a soporte.',
};
