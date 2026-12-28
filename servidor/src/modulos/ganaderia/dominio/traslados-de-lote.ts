import { FechaAnteriorALaVigente } from './errores-de-animales.js';
import { AnteriorAUnTraslado } from './errores-de-movimientos.js';
import { TrasladoNoEsElUltimo } from './errores-de-traslados.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import type { PropiedadesDeRegistroDiario } from './registro-diario.js';

/**
 * Trasladar el lote completo saca sus cabezas de una finca y las mete en otra. Cambiar después algo anterior dejaría
 * cabezas en la finca de donde salió (o la dejaría en negativo): primero se anula el traslado. `libro` son los
 * movimientos vigentes de un lote en el orden en que pasaron.
 */
function salidasDelLoteCompleto(libro: readonly PropiedadesDeMovimiento[]): PropiedadesDeMovimiento[] {
  const entradas = new Set(libro.filter((m) => m.tipo === 'traslado_entrada').map((m) => m.parId));
  return libro.filter((m) => m.tipo === 'traslado_salida' && entradas.has(m.parId));
}

type RegistroDelLote = Pick<PropiedadesDeRegistroDiario, 'fecha' | 'estado' | 'localidadId'>;

const rechazo = (fecha: string) =>
  new AnteriorAUnTraslado(`El lote se trasladó de finca el ${fecha}: anule primero ese traslado.`, { fecha });

/** @throws AnteriorAUnTraslado si `fecha` es anterior a un traslado del lote completo. */
export function exigirDesdeElUltimoTraslado(libro: readonly PropiedadesDeMovimiento[], fecha: string): void {
  const posterior = salidasDelLoteCompleto(libro).find((m) => m.fecha > fecha);
  if (posterior) throw rechazo(posterior.fecha);
}

/**
 * @throws AnteriorAUnTraslado si algo de lo que se anula pasó antes de un traslado del lote completo que sigue vigente.
 */
export function exigirSinTrasladoPosterior(
  libro: readonly PropiedadesDeMovimiento[],
  anulados: ReadonlySet<string>,
): void {
  const primero = libro.findIndex((m) => anulados.has(m.id.valor));
  if (primero < 0) return;
  const posterior = salidasDelLoteCompleto(libro.slice(primero + 1)).find((m) => !anulados.has(m.id.valor));
  if (posterior) throw rechazo(posterior.fecha);
}

/**
 * El lote completo no se traslada antes de su último registro diario: quedaría lo recogido en una finca de la que ya se
 * había ido.
 * @throws FechaAnteriorALaVigente si hay un registro vigente posterior.
 */
export function exigirSinRegistroPosterior(registros: readonly RegistroDelLote[], fecha: string): void {
  const posterior = registros.find((r) => r.estado === 'vigente' && r.fecha > fecha);
  if (posterior)
    throw new FechaAnteriorALaVigente(
      `El lote tiene un registro del día del ${posterior.fecha}: el traslado no puede ser antes.`,
    );
}

/** @throws TrasladoNoEsElUltimo si ya se anotó en la finca de destino desde el día del traslado. */
export function exigirSinRegistrosEnElDestino(
  registros: readonly RegistroDelLote[],
  { fecha, destino }: { fecha: string; destino: string },
): void {
  if (registros.some((r) => r.estado === 'vigente' && r.localidadId === destino && r.fecha >= fecha))
    throw new TrasladoNoEsElUltimo('Después de este traslado hubo registros del día en el lote: anúlelos primero.');
}

/**
 * El traslado del lote completo solo se anula si es lo último que le pasó. `trasladoId` es el que se anula y `destino`
 * la finca a la que lo llevó.
 * @throws TrasladoNoEsElUltimo si después se anotó algo en el lote.
 */
export function exigirUltimoDelLote(
  libro: readonly PropiedadesDeMovimiento[],
  { trasladoId, fecha, destino }: { trasladoId: string; fecha: string; destino: string },
): void {
  const ultima = libro.reduce((indice, m, i) => (m.trasladoId === trasladoId ? i : indice), -1);
  const despues = libro.some(
    (m, i) => m.trasladoId !== trasladoId && (i > ultima || (m.localidadId === destino && m.fecha > fecha)),
  );
  if (despues) throw new TrasladoNoEsElUltimo('Después de este traslado hubo otros movimientos en el lote.');
}
