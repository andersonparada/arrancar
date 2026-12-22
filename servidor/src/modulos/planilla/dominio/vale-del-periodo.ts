/** Lo que decide cuánto se cobra de un vale del período en una planilla (§37.5 c). Dinero en centavos. */
export interface DatosDelVale {
  /** ¿La planilla que se calcula es la ordinaria del período en que se entregó el vale? */
  esDeSuPeriodo: boolean;
  montoTotalCentavos: number;
  saldoCentavos: number;
  /** Lo que ya tomó la planilla del período del vale. */
  tomadoEnSuPeriodoCentavos: number;
  /** La foto de `planilla.anticipos.periodos_minimos` al crear el anticipo. */
  periodosMinimos: number;
}

/**
 * La planilla del período del vale cobra todo el saldo (el neto lo recorta a lo que alcance). Lo que no cupo, `E`, se cobra
 * en las siguientes en `E / períodos mínimos`, sin reescribir el descuento.
 */
export function cuotaDelVale(datos: DatosDelVale): number {
  const { esDeSuPeriodo, montoTotalCentavos, saldoCentavos, tomadoEnSuPeriodoCentavos, periodosMinimos } = datos;
  if (esDeSuPeriodo) return Math.max(0, saldoCentavos);
  const excedente = Math.max(0, montoTotalCentavos - tomadoEnSuPeriodoCentavos);
  return Math.min(Math.ceil(excedente / periodosMinimos), Math.max(0, saldoCentavos));
}
