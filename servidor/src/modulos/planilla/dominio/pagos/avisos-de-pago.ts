/** Un aviso al pagar: su código y el nombre de la persona. Nunca lleva cifras de dinero ni de cuentas. */
export interface AvisoDePago {
  codigo: string;
  detalle: string;
}

/** Lo que se sabe de la cuenta de la persona a quien se transfiere (S1). */
export interface CuentaDelRecibo {
  nombre: string;
  cuentaCambiadaEn: Date | null;
  /** La misma cuenta (banco y número) está en otro trabajador de la empresa. */
  cuentaRepetida: boolean;
}

const MS_POR_DIA = 86_400_000;

function cambioReciente(cambiadaEn: Date | null, { hoy, dias }: { hoy: string; dias: number }): boolean {
  if (cambiadaEn === null) return false;
  return (Date.parse(`${hoy}T00:00:00Z`) - cambiadaEn.getTime()) / MS_POR_DIA < dias;
}

/**
 * Los avisos antifraude de una transferencia (S1): la cuenta se cambió hace menos de `dias` días, o la misma cuenta está
 * en dos o más trabajadores. No bloquean: quien paga decide.
 */
export function avisosDeCuenta(
  cuentas: readonly CuentaDelRecibo[],
  contexto: { hoy: string; dias: number },
): AvisoDePago[] {
  const avisos: AvisoDePago[] = [];
  for (const cuenta of cuentas) {
    if (cambioReciente(cuenta.cuentaCambiadaEn, contexto)) {
      avisos.push({ codigo: 'cuenta_reciente', detalle: cuenta.nombre });
    }
    if (cuenta.cuentaRepetida) avisos.push({ codigo: 'cuenta_repetida', detalle: cuenta.nombre });
  }
  return avisos;
}

/**
 * Los avisos del archivo para la banca (S1): se calculan con la cuenta de **hoy**, no con la del día del pago. Avisa si la
 * cuenta se cambió desde el día del pago (el dinero iría a una cuenta que nadie vio al pagar) o si está repetida.
 */
export function avisosDeArchivoDeBanca(cuentas: readonly CuentaDelRecibo[], fechaDelPago: string): AvisoDePago[] {
  const desde = Date.parse(`${fechaDelPago}T00:00:00Z`);
  const avisos: AvisoDePago[] = [];
  for (const cuenta of cuentas) {
    if (cuenta.cuentaCambiadaEn !== null && cuenta.cuentaCambiadaEn.getTime() >= desde) {
      avisos.push({ codigo: 'cuenta_cambiada_despues_del_pago', detalle: cuenta.nombre });
    }
    if (cuenta.cuentaRepetida) avisos.push({ codigo: 'cuenta_repetida', detalle: cuenta.nombre });
  }
  return avisos;
}

/**
 * Bancarización (C8, Decreto 4-2012): un solo recibo pagado en efectivo a una persona que llega al umbral. Sin umbral
 * cargado por soporte (§18) no hay aviso, porque no se adivina la cifra.
 */
export function avisosDeBancarizacion(
  recibos: readonly { nombre: string; montoCentavos: number }[],
  umbralCentavos: number | null,
): AvisoDePago[] {
  if (umbralCentavos === null) return [];
  return recibos
    .filter(({ montoCentavos }) => montoCentavos >= umbralCentavos)
    .map(({ nombre }): AvisoDePago => ({ codigo: 'bancarizacion_por_recibo', detalle: nombre }));
}
