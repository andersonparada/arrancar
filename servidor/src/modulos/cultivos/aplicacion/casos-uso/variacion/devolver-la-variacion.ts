import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { RenglonDeInsumoRecalculado } from '../../../../core/contratos/cultivos.contratos.js';
import type { ReferenciasDeAplicaciones } from '../../puertos/aplicaciones.js';
import type {
  AjusteDevuelto,
  Devolucion,
  DevolucionesDeVariacion,
  RecalculoDevuelto,
  RecalculoRestituido,
} from '../../puertos/devoluciones-de-variacion.js';
import { tiposDeInventarioDe } from '../aplicaciones/datos-de-aplicacion-para-otros.js';
import { eventoDeAjuste } from '../aplicaciones/eventos-de-ajuste-de-division.js';
import { eventoDeRecalculos } from '../aplicaciones/eventos-de-recalculo.js';
import {
  devolverLaManoDeObra,
  type DependenciasDeManoDeObra,
  type ManoDeObraDevuelta,
} from './devolver-la-mano-de-obra.js';

export interface DependenciasDeDevolucion extends DependenciasDeManoDeObra {
  devoluciones: DevolucionesDeVariacion;
  referencias: Pick<ReferenciasDeAplicaciones, 'insumos'>;
}

type DevolucionDelCiclo = Omit<Devolucion, 'recalculo'> & { recalculo: RecalculoDevuelto | null };

export interface VariacionDevuelta {
  recalculos: RecalculoDevuelto[];
  ajustes: AjusteDevuelto[];
  manoDeObra: ManoDeObraDevuelta[];
  eventos: EventoDominio[];
}

/** Lo que entra a la auditoría de quien reabre. */
export const paraAuditar = ({ recalculos, ajustes, manoDeObra }: VariacionDevuelta) => ({
  recalculos,
  ajustes,
  manoDeObra,
});

/** Uno por uno; cada uno con su fecha o, con ese mes cerrado, el primer día abierto. */
async function devolverPendientes(
  { devoluciones, fechas }: DependenciasDeDevolucion,
  operador: Operador,
  cicloId: string,
): Promise<Devolucion[]> {
  const devueltas: Devolucion[] = [];
  for (const pendiente of await devoluciones.pendientesDe(cicloId)) {
    const abierta = (await fechas.primerDiaAbierto(operador, pendiente.fecha)) ?? pendiente.fecha;
    devueltas.push(await devoluciones.devolver(pendiente, abierta));
  }
  return devueltas;
}

function renglonDe(recalculo: RecalculoDevuelto, tipoDeInventario: string): RenglonDeInsumoRecalculado {
  const { montoCentavos, ...datos } = recalculo;
  return {
    ...datos,
    ...{ tipoDeInventario, diferenciaCentavos: montoCentavos },
    ...{ tratamiento: 'desde_variacion', contrapartida: 'variacion' },
  };
}

/** Un recálculo propio es de una aplicación del ciclo que se reabre: su ciclo, cultivo y clase son los de él. */
function delCiclo(ciclo: Ciclo, recalculo: RecalculoRestituido): RecalculoDevuelto {
  const { cultivoId, clase } = ciclo.instantanea();
  return { ...recalculo, cicloId: ciclo.id.valor, cultivoId, claseDeCiclo: clase };
}

/** Un solo evento con todos los recálculos devueltos y, después, los ajustes. */
async function eventosDe(
  dependencias: DependenciasDeDevolucion,
  operador: Operador,
  devueltas: readonly DevolucionDelCiclo[],
): Promise<EventoDominio[]> {
  const recalculos = devueltas.flatMap(({ recalculo }) => recalculo ?? []);
  const ajustes = devueltas.flatMap((devuelta) => devuelta.ajustes);
  const articulos = [...recalculos, ...ajustes].map(({ articuloId }) => articuloId);
  if (articulos.length === 0) return [];
  const tipos = tiposDeInventarioDe(await dependencias.referencias.insumos([...new Set(articulos)]));
  const tipoDe = (articuloId: string) => tipos.get(articuloId) ?? '';
  const { empresaId } = operador;
  const renglones = recalculos.map((recalculo) => renglonDe(recalculo, tipoDe(recalculo.articuloId)));
  return [
    ...(renglones.length > 0 ? [eventoDeRecalculos(empresaId, renglones)] : []),
    ...ajustes.map((ajuste) => eventoDeAjuste({ empresaId, tipoDeInventario: tipoDe(ajuste.articuloId), ajuste })),
  ];
}

/**
 * Al reabrir un ciclo, lo que estaba en variación de producción vuelve a él: sus recálculos propios que llegaron cerrado
 * y lo que se le llevó por una división (con la parte que toca, en cadena, a los ciclos que salieron de él), aunque
 * después no se anule nada, y la mano de obra de planillas que llegó con él cerrado. El ciclo ya debe estar abierto y guardado.
 */
export async function devolverLaVariacion(
  dependencias: DependenciasDeDevolucion,
  operador: Operador,
  ciclo: Ciclo,
): Promise<VariacionDevuelta> {
  const leidas = await devolverPendientes(dependencias, operador, ciclo.id.valor);
  const devueltas = leidas.map(({ recalculo, ajustes }) => ({
    recalculo: recalculo && delCiclo(ciclo, recalculo),
    ajustes,
  }));
  const planillas = await devolverLaManoDeObra(dependencias, operador, ciclo);
  return {
    recalculos: devueltas.flatMap(({ recalculo }) => recalculo ?? []),
    ajustes: devueltas.flatMap(({ ajustes }) => ajustes),
    manoDeObra: planillas.manoDeObra,
    eventos: [...(await eventosDe(dependencias, operador, devueltas)), ...planillas.eventos],
  };
}
