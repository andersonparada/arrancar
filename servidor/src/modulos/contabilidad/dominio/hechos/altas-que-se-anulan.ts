/** El alta que una anulación deja sin partida cuando se cancela, y con qué se reconoce que anuló y no devolvió. */
export interface AltaQueSeAnula {
  alta: string;
  anulacion: string;
  /** El dato que identifica el documento en los dos eventos. */
  llave: string;
  /** Sin ella, toda anulación cuenta: lo devuelto a la bandeja lo trae la apertura sin asignar y no se cuenta. */
  soloSi?: Condicion;
  /**
   * Cuáles eventos con el nombre de `anulacion` son de esta alta, cuando el mismo nombre anula dos cosas con la misma
   * llave: la apertura de un fondo y su aumento. Los demás no se miran, tampoco como anulación intermedia.
   */
  cuales?: Condicion;
}

/** Un dato del evento y el valor que debe traer. */
interface Condicion {
  dato: string;
  valor: string;
}

const CON_INVERSO: Condicion = { dato: 'anulacionEnBancos', valor: 'con_inverso' };

/** Lo que el módulo que informa cuenta por fecha: registrado tarde y anulado, la apertura nueva lo trae. */
export const ALTAS_QUE_SE_ANULAN: readonly AltaQueSeAnula[] = [
  // Con inverso, Bancos cuenta el original hasta la fecha del inverso; sin él lo olvida y no hay nada que volver a hacer.
  {
    alta: 'bancos.movimiento_registrado',
    anulacion: 'bancos.movimiento_anulado',
    llave: 'movimientoId',
    soloSi: { dato: 'forma', valor: 'con_inverso' },
  },
  {
    alta: 'bancos.transferencia_registrada',
    anulacion: 'bancos.transferencia_anulada',
    llave: 'transferenciaId',
    soloSi: { dato: 'forma', valor: 'con_inverso' },
  },
  // Cultivos cuenta la labor hasta que se anula; la anterior al inicio de la empresa la olvida y no se asienta nada.
  { alta: 'cultivos.jornales_devengados', anulacion: 'cultivos.jornales_anulados', llave: 'laborId' },
  {
    alta: 'cultivos.costo_de_planilla_asignado',
    anulacion: 'cultivos.costo_de_planilla_anulado',
    llave: 'planillaId',
  },
  {
    alta: 'libro-de-compras.documento_registrado',
    anulacion: 'libro-de-compras.documento_anulado',
    llave: 'documentoId',
  },
  // La factura de un recibo (FAC-LLEGA) se anula como cualquier documento.
  {
    alta: 'libro-de-compras.recibo_respaldado',
    anulacion: 'libro-de-compras.documento_anulado',
    llave: 'documentoId',
  },
  // Los pagos de «Compras ya pagadas», los normales y los de aclarar.
  { alta: 'libro-de-compras.pago_registrado', anulacion: 'libro-de-compras.pago_anulado', llave: 'pagoId' },
  { alta: 'libro-de-compras.pago_aclarado', anulacion: 'libro-de-compras.pago_anulado', llave: 'pagoId' },
  {
    alta: 'libro-de-compras.retencion_absorbida_revertida',
    anulacion: 'libro-de-compras.retencion_absorbida_anulada',
    llave: 'pagoId',
  },
  {
    alta: 'caja-chica.comprobante_asignado',
    anulacion: 'caja-chica.comprobante_quitado',
    llave: 'comprobanteId',
    soloSi: { dato: 'motivo', valor: 'anulado' },
  },
  {
    alta: 'cuentas-por-liquidar.gasto_asignado',
    anulacion: 'cuentas-por-liquidar.gasto_quitado',
    llave: 'gastoId',
    soloSi: { dato: 'volvioALaBandeja', valor: 'false' },
  },
  {
    alta: 'planilla.retencion_reasignada',
    anulacion: 'planilla.reasignacion_de_retencion_quitada',
    llave: 'autorizacionId',
  },
  // Planilla (CT-ORI-p): lo registrado tarde y anulado no deja nada en las cuentas del contador; se deshacen las dos.
  ...[
    ['planilla.planilla_aprobada', 'planilla.planilla_anulada', 'planillaId'],
    ['planilla.pago_registrado', 'planilla.pago_anulado', 'pagoId'],
    ['planilla.retiro_abierto', 'planilla.retiro_anulado', 'retiroId'],
    ['planilla.anticipo_pagado', 'planilla.anticipo_anulado', 'descuentoId'],
    ['planilla.abono_registrado', 'planilla.abono_anulado', 'movimientoDeDescuentoId'],
    ['planilla.reintegro_registrado', 'planilla.reintegro_anulado', 'movimientoDeDescuentoId'],
    ['planilla.deuda_registrada', 'planilla.deuda_anulada', 'descuentoId'],
    ['planilla.declaracion_pagada', 'planilla.pago_de_declaracion_anulado', 'declaracionId'],
    ['planilla.ajuste_minimo_registrado', 'planilla.ajuste_minimo_anulado', 'declaracionId'],
    ['planilla.isr_retenido_pagado', 'planilla.pago_de_isr_anulado', 'pagoId'],
    ['planilla.retencion_pagada', 'planilla.pago_de_retencion_anulado', 'pagoId'],
  ].map(([alta, anulacion, llave]) => ({ alta: alta!, anulacion: anulacion!, llave: llave! })),
  // Caja chica y el anticipo cuentan hasta el inverso de Bancos; sin él olvidan el registro en todos los cortes.
  {
    alta: 'caja-chica.fondo_abierto',
    anulacion: 'caja-chica.cambio_de_monto_anulado',
    llave: 'fondoId',
    cuales: { dato: 'tipo', valor: 'apertura' },
    soloSi: CON_INVERSO,
  },
  {
    alta: 'caja-chica.monto_del_fondo_cambiado',
    anulacion: 'caja-chica.cambio_de_monto_anulado',
    llave: 'cambioId',
    soloSi: CON_INVERSO,
  },
  {
    alta: 'caja-chica.reposicion_registrada',
    anulacion: 'caja-chica.reposicion_anulada',
    llave: 'reposicionId',
    soloSi: CON_INVERSO,
  },
  // El faltante o sobrante cuenta hasta el día de anular el arqueo, haya o no banco.
  { alta: 'caja-chica.arqueo_registrado', anulacion: 'caja-chica.arqueo_anulado', llave: 'arqueoId' },
  {
    alta: 'cuentas-por-liquidar.anticipo_entregado',
    anulacion: 'cuentas-por-liquidar.anticipo_anulado',
    llave: 'anticipoId',
    soloSi: CON_INVERSO,
  },
  // Reabrir olvida la liquidación, pero Bancos cuenta su depósito o reembolso hasta el inverso (CT-ORI-r2b).
  {
    alta: 'cuentas-por-liquidar.anticipo_liquidado',
    anulacion: 'cuentas-por-liquidar.anticipo_reabierto',
    llave: 'anticipoId',
    soloSi: CON_INVERSO,
  },
];

/**
 * Las anulaciones que, deshechas sus partidas al rearmar la apertura, se vuelven a evaluar en vez de quedar como
 * anteriores al inicio: la apertura nueva trae lo que anularon.
 */
export const SE_VUELVEN_A_ASENTAR: readonly string[] = [
  ...ALTAS_QUE_SE_ANULAN.map(({ anulacion }) => anulacion),
  'cuentas-por-pagar.ajuste_anulado',
];
