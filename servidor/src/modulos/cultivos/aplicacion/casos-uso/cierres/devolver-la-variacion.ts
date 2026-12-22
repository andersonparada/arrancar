import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { AjusteDevuelto } from '../../puertos/devoluciones-de-variacion.js';
import { tiposDeInventarioDe } from '../aplicaciones/datos-de-aplicacion-para-otros.js';
import { eventoDeAjuste } from '../aplicaciones/eventos-de-ajuste-de-division.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';

export interface VariacionDevuelta {
  ajustes: AjusteDevuelto[];
  eventos: Array<ReturnType<typeof eventoDeAjuste>>;
}

async function devolverPendientes(
  dependencias: DependenciasDeCierres,
  operador: Operador,
  cicloId: string,
): Promise<AjusteDevuelto[]> {
  const { devoluciones, fechas } = dependencias;
  const creados: AjusteDevuelto[] = [];
  for (const { ajusteId, fecha } of await devoluciones.pendientesDe(cicloId)) {
    const abierta = (await fechas.primerDiaAbierto(operador, fecha)) ?? fecha;
    creados.push(...(await devoluciones.devolver(ajusteId, abierta)));
  }
  return creados;
}

/**
 * Al reabrir un ciclo que salió de una división, lo que se le había llevado a variación de producción vuelve a él (y, en
 * cadena, la parte del ciclo siguiente sale de él), aunque después no se anule nada. El ciclo ya debe estar abierto.
 */
export async function devolverLaVariacion(
  dependencias: DependenciasDeCierres,
  operador: Operador,
  ciclo: Ciclo,
): Promise<VariacionDevuelta> {
  const ajustes = await devolverPendientes(dependencias, operador, ciclo.id.valor);
  if (ajustes.length === 0) return { ajustes, eventos: [] };
  const articulos = await dependencias.referencias.insumos([...new Set(ajustes.map((a) => a.articuloId))]);
  const tipos = tiposDeInventarioDe(articulos);
  const eventos = ajustes.map((ajuste) =>
    eventoDeAjuste({ empresaId: operador.empresaId, tipoDeInventario: tipos.get(ajuste.articuloId) ?? '', ajuste }),
  );
  return { ajustes, eventos };
}

/** Lo que el costo del ciclo cambió: lo que volvió a él menos lo que pasó a los ciclos que salieron de él. */
function netoDelCiclo(ajustes: readonly AjusteDevuelto[], cicloId: string): number {
  return ajustes.reduce((suma, ajuste) => {
    if (ajuste.tratamiento === 'desde_variacion' && ajuste.cicloNuevoId === cicloId) return suma + ajuste.montoCentavos;
    if (ajuste.tratamiento === 'a_variacion' && ajuste.cicloDeOrigenId === cicloId) return suma - ajuste.montoCentavos;
    return suma;
  }, 0);
}

/** El aviso de la reapertura; el monto solo lo lee quien ve costos. */
export function avisoDeLoDevuelto(
  devuelta: VariacionDevuelta,
  entrada: { cicloId: string; verCostos: boolean },
): AvisoDeCierre[] {
  if (devuelta.ajustes.length === 0) return [];
  const monto = entrada.verCostos ? ` (Q ${deCentavos(netoDelCiclo(devuelta.ajustes, entrada.cicloId))})` : '';
  const mensaje = `Volvió a este ciclo costo que estaba en variación de producción agrícola por una división${monto}.`;
  return [{ codigo: 'variacion_devuelta_al_ciclo', mensaje }];
}
