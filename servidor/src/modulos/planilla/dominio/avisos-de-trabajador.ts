/** Un embargo de una relación anterior: `vigente` se retiene también en la relación nueva; `terminado_con_saldo` hay que confirmarlo con el juzgado. */
export type CasoDeEmbargoAnterior = 'vigente' | 'terminado_con_saldo';

export type AvisoDeTrabajador =
  | 'datos_incompletos'
  | 'relacion_vencida'
  | 'afiliado_sin_numero'
  | 'sin_igss'
  | 'embargo_vigente_de_una_relacion_anterior'
  | 'embargo_terminado_con_saldo_de_una_relacion_anterior';

interface TrabajadorParaAvisos {
  datosIncompletos: boolean;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
}

interface RelacionParaAvisos {
  fechaDeFin: string | null;
  fechaDeFinEstimada: string | null;
}

/**
 * Lo que conviene avisar de una persona (no bloquea nada y no lleva cifras): faltan datos, el IGSS (sin afiliar o
 * afiliación en trámite sin número) y la relación por plazo u obra cuya fecha estimada de fin ya pasó (D22-9). El aviso
 * `relacion_sin_actividad` llega con las novedades (PL-4).
 */
export function avisosDeTrabajador(
  trabajador: TrabajadorParaAvisos,
  relaciones: readonly RelacionParaAvisos[],
  hoy: string,
): AvisoDeTrabajador[] {
  const avisos: AvisoDeTrabajador[] = [];
  if (trabajador.datosIncompletos) avisos.push('datos_incompletos');
  if (!trabajador.afiliadoIgss) avisos.push('sin_igss');
  if (trabajador.afiliadoIgss && trabajador.numeroDeAfiliacion === null) avisos.push('afiliado_sin_numero');
  const vencida = relaciones.some(
    ({ fechaDeFin, fechaDeFinEstimada }) =>
      fechaDeFin === null && fechaDeFinEstimada !== null && fechaDeFinEstimada < hoy,
  );
  if (vencida) avisos.push('relacion_vencida');
  return avisos;
}
