import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FechaAnteriorALaVigente } from '../../../dominio/errores-de-animales.js';
import { TrasladoInvalido, TrasladoSinAnimales } from '../../../dominio/errores-de-traslados.js';
import type { Lote } from '../../../dominio/lote.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import { exigirSaldoPara, saldoAl } from '../../../dominio/saldo-diario.js';
import { exigirSinRegistroPosterior } from '../../../dominio/traslados-de-lote.js';
import type { SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { exigirCategoria, exigirFechaDelLote, vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { exigirMismoDueno } from '../movimientos-de-lote/lotes-compatibles.js';
import { retiroDelPaso, type RetirosDelPaso } from '../movimientos-de-lote/retiro-del-paso.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

export interface LineaTrasladada {
  categoria: string;
  cabezas: number;
}

export interface CabezasPorTrasladar {
  origen: Lote;
  /** El mismo de origen cuando el lote viaja completo. */
  destino: Lote;
  lineas: LineaTrasladada[];
  retiro: RetirosDelPaso | null;
}

interface LoteCompleto {
  origen: Lote;
  destino: Lote;
  libro: readonly PropiedadesDeMovimiento[];
  fecha: string;
}

const fechasDelLote = ({ libro, reloj, cierre }: DependenciasDeTraslados) => ({ movimientos: libro, reloj, cierre });

/** Todo lo que tiene el lote; no se fecha antes de su último movimiento. */
function todoElLote(libro: readonly PropiedadesDeMovimiento[], fecha: string): LineaTrasladada[] {
  const posterior = libro.find((m) => m.fecha > fecha);
  if (posterior)
    throw new FechaAnteriorALaVigente(
      `El lote tiene movimientos del ${posterior.fecha}: el traslado no puede ser antes.`,
    );
  const lineas = [...new Set(libro.map((m) => m.categoria))]
    .sort()
    .map((categoria) => ({ categoria, cabezas: saldoAl(libro, fecha, categoria) }))
    .filter((linea) => linea.cabezas > 0);
  if (lineas.length === 0) throw new TrasladoSinAnimales('El lote no tiene cabezas que trasladar.');
  return lineas;
}

function exigirParte(
  libro: readonly PropiedadesDeMovimiento[],
  destino: Lote,
  { fecha, lineas }: { fecha: string; lineas: LineaTrasladada[] },
): void {
  if (new Set(lineas.map((l) => l.categoria)).size !== lineas.length)
    throw new TrasladoInvalido('Anote cada categoría una sola vez.');
  for (const { categoria, cabezas } of lineas) {
    exigirCategoria(destino, categoria);
    exigirSaldoPara(libro, { fecha, categoria, cabezas, tipo: 'traslado_salida' });
  }
}

/** El lote entero: ni su libro ni sus registros diarios pueden tener algo posterior al traslado. */
async function completo(
  { registros }: DependenciasDeTraslados,
  { origen, destino, libro, fecha }: LoteCompleto,
): Promise<CabezasPorTrasladar> {
  const lineas = todoElLote(libro, fecha);
  const anotados = (await registros.delLote(origen.id.valor)).map((r) => r.instantanea());
  exigirSinRegistroPosterior(anotados, fecha);
  return { origen, destino, lineas, retiro: null };
}

/**
 * Revisa el traslado de un lote por cabezas, completo o en parte, con sus lotes ya bloqueados.
 * @throws TrasladoInvalido, TrasladoSinAnimales, FechaAnteriorALaVigente, SaldoDeLoteInsuficiente, LoteCerrado,
 *   FechaFutura, PeriodoCerradoEnGanaderia, MovimientoInvalido, PasoAntesDeUnaAplicacion o PasoSinRetiro.
 */
export async function prepararTrasladoDeCabezas(
  dependencias: DependenciasDeTraslados,
  operador: Operador,
  { solicitud, origen, destino }: { solicitud: SolicitudDeTraslado; origen: Lote; destino: Lote },
): Promise<CabezasPorTrasladar> {
  const { fecha, localidadDeDestinoId, lineas: pedidas } = solicitud;
  await dependencias.localidades.exigir(localidadDeDestinoId);
  if (origen.instantanea().localidadId === localidadDeDestinoId)
    throw new TrasladoInvalido('Un lote por cabezas se traslada a otra finca; dentro de la finca se pasan cabezas.');
  await exigirFechaDelLote(operador, fechasDelLote(dependencias), { lote: origen, fecha });
  const libro = vigentes(await dependencias.libro.delLote(origen.id.valor));
  if (!pedidas) return completo(dependencias, { origen, destino, libro, fecha });
  await exigirFechaDelLote(operador, fechasDelLote(dependencias), { lote: destino, fecha });
  exigirMismoDueno({ origen, destino });
  if (destino.instantanea().localidadId !== localidadDeDestinoId)
    throw new TrasladoInvalido('El lote que recibe las cabezas es de otra finca que el destino.');
  exigirParte(libro, destino, { fecha, lineas: pedidas });
  const cabezas = pedidas.reduce((total, linea) => total + linea.cabezas, 0);
  const fuentes = { retiros: dependencias.retiros, movimientos: dependencias.libro };
  const retiro = await retiroDelPaso(fuentes, { origen, destino, libro }, { fecha, cabezas });
  return { origen, destino, lineas: pedidas, retiro };
}
