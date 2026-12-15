import { FechaDeCierreInvalida, MotivoDeReaperturaInvalido, PeriodoCerradoEnGanaderia } from './errores-de-cierre.js';

/** Una fila del historial de cierres: lo que quedó vigente tras cerrar o reabrir. */
export interface CambioDeCierre {
  accion: 'cerrar' | 'reabrir';
  cerradoHasta: string;
  motivo: string | null;
}

/**
 * Revisa que ninguna de las fechas que toca una operación esté dentro del cierre. Se pasan todas las fechas
 * relevantes: la del evento y, al anular, también la del registro anulado. Sin cierre, todo está abierto.
 * @throws PeriodoCerradoEnGanaderia si alguna fecha es igual o anterior a la de cierre.
 */
export function exigirFueraDelCierre(fechas: readonly (string | null)[], cerradoHasta: string | null): void {
  if (cerradoHasta === null) return;
  const cerrada = fechas.find((fecha) => fecha !== null && fecha <= cerradoHasta);
  if (cerrada)
    throw new PeriodoCerradoEnGanaderia(
      `Ganadería está cerrada hasta el ${cerradoHasta}; para registrar o corregir el ${cerrada} hay que reabrirla.`,
    );
}

/**
 * Cerrar mueve la fecha de cierre hacia adelante, nunca a un día futuro.
 * @throws FechaDeCierreInvalida si la fecha es futura o no es posterior a la vigente.
 */
export function cerrar({
  vigente,
  fecha,
  hoy,
}: {
  vigente: string | null;
  fecha: string;
  hoy: string;
}): CambioDeCierre {
  if (fecha > hoy) throw new FechaDeCierreInvalida('No se puede cerrar Ganadería hasta una fecha futura.');
  if (vigente !== null && fecha <= vigente)
    throw new FechaDeCierreInvalida(`La fecha de cierre debe ser posterior al ${vigente}, que ya está cerrado.`);
  return { accion: 'cerrar', cerradoHasta: fecha, motivo: null };
}

/**
 * Reabrir mueve la fecha de cierre hacia atrás, con un motivo de 10 a 300 caracteres.
 * @throws FechaDeCierreInvalida si no hay cierre o la fecha no es anterior a la vigente.
 * @throws MotivoDeReaperturaInvalido si el motivo no tiene de 10 a 300 caracteres.
 */
export function reabrir(datos: { vigente: string | null; fecha: string; motivo: string }): CambioDeCierre {
  const { vigente, fecha, motivo } = datos;
  if (vigente === null) throw new FechaDeCierreInvalida('Ganadería no tiene ningún cierre que reabrir.');
  if (fecha >= vigente) throw new FechaDeCierreInvalida(`La nueva fecha de cierre debe ser anterior al ${vigente}.`);
  const limpio = motivo.trim();
  if (limpio.length < 10 || limpio.length > 300)
    throw new MotivoDeReaperturaInvalido('El motivo de reabrir lleva de 10 a 300 caracteres.');
  return { accion: 'reabrir', cerradoHasta: fecha, motivo: limpio };
}
