/** Los conceptos de sistema que Bancos le reserva a Planilla (`docs/modulos/diseno-planilla.md` §22 y §37.8). */
export type ClaveDeConceptoDePlanilla =
  | 'pago_de_planilla'
  | 'efectivo_para_planilla'
  | 'devolucion_de_efectivo_para_planilla'
  | 'faltante_de_efectivo_de_planilla'
  | 'pago_de_cuotas_igss'
  | 'pago_de_isr_retenido'
  | 'pago_de_retencion_a_tercero'
  | 'anticipo_de_salario'
  | 'cobro_a_trabajador'
  | 'reintegro_a_trabajador';
