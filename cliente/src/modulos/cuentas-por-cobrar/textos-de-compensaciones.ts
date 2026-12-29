/** Nombres y textos de las compensaciones, en palabras de quien no sabe contabilidad. */
export const VENTANAS_DE_COMPENSACIONES = {
  titulo: 'Compensaciones',
  descripcion: 'Lo que usted le debía a alguien y esa persona le debía a usted, dado por pagado entre sí sin dinero.',
  nueva: 'Compensar lo que se deben',
  descripcionDeLaNueva:
    'Se rebaja lo mismo de lo que le deben y de lo que usted debe. No entra ni sale dinero. Firmen un papel con el acuerdo.',
  compensar: 'Compensar con lo que le debo',
  ficha: 'Compensación',
  anular: 'Anular compensación',
  imprimir: 'Imprimir la liquidación',
  reporte: 'Compensaciones por período',
  descripcionDelReporte: 'Las compensaciones con fecha en el período. El total suma solo las vigentes.',
} as const;

export const NOMBRES_DE_RESPALDO = {
  liquidacion_firmada: 'Liquidación firmada',
  escritura_publica: 'Escritura pública',
  contrato_de_cuenta_corriente: 'Contrato de cuenta corriente',
} as const;
