import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { FechaDeCierreCerrada, PlantacionFueraDeEstado } from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido } from '../../../dominio/errores-de-ciclos.js';
import type { PlantacionDto } from '../../dto/plantacion.dto.js';
import type { ActivosDePlantaciones } from '../../puertos/activos-de-plantaciones.js';
import type { FechasAbiertas } from '../../puertos/asignaciones.js';
import type { ConsultasParaCerrar } from '../../puertos/cierres.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { RepartosSinElCiclo } from '../../puertos/repartos.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ConsultasPlantaciones, RepositorioPlantaciones } from '../../puertos/repositorio-plantaciones.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';

/** Lo que usan los casos de uso del paso de una plantación a producción, su deshecho y su retiro. */
export interface DependenciasDeProduccion {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  plantaciones: RepositorioPlantaciones;
  consultasDePlantaciones: ConsultasPlantaciones;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  costos: ConsultasParaCerrar;
  fechas: FechasAbiertas;
  activos: ActivosDePlantaciones;
  repartos: RepartosSinElCiclo;
}

/** La fecha del paso (hoy por omisión): ni futura ni en un período cerrado. */
export async function fechaDelPaso(
  dependencias: DependenciasDeProduccion,
  operador: Operador,
  pedida: string | undefined,
): Promise<string> {
  const hoy = await dependencias.reloj.hoy(operador);
  const fecha = pedida ?? hoy;
  if (fecha > hoy) throw new CicloInvalido('La fecha no puede ser futura.');
  const abierto = await dependencias.fechas.primerDiaAbierto(operador, fecha);
  if (abierto !== null) throw new FechaDeCierreCerrada(abierto);
  return fecha;
}

/**
 * El ciclo de formación de la plantación, con su fila bloqueada.
 * @throws PlantacionFueraDeEstado si la plantación no tiene ciclo de formación.
 */
export async function cicloDeFormacionDe(
  ciclos: RepositorioCiclos,
  plantacion: Pick<PlantacionDto, 'cicloDeFormacionId'>,
): Promise<Ciclo> {
  if (!plantacion.cicloDeFormacionId) throw new PlantacionFueraDeEstado('La plantación no tiene ciclo de formación.');
  return cicloExistente(ciclos, plantacion.cicloDeFormacionId);
}

/** Los datos que todo evento de la plantación lleva de su ciclo de formación (la plantación no tiene ciclo propio). */
export function baseDeEventoDeProduccion(ciclo: Ciclo, fecha: string) {
  const { id, empresaId, localidadId, cultivoId, clase } = ciclo.instantanea();
  return { empresaId: empresaId.valor, localidadId, cicloId: id.valor, cultivoId, claseDeCiclo: clase, fecha };
}

/** Una fila del auxiliar del ciclo de formación por lo que pasó a Activos fijos (`traslado_a_activo`, resta) o su contraria. */
export function filaDeTraslado(
  ciclo: Ciclo,
  entrada: { activoId: string; fecha: string; montoCentavos: number; esReversa: boolean },
) {
  const { id, localidadId, empresaId } = ciclo.instantanea();
  const { activoId, fecha, montoCentavos, esReversa } = entrada;
  return {
    ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, fecha, rubroId: null, parcelaId: null },
    ...{ esReversa, montoCentavos },
    origen: 'traslado_a_activo',
    origenId: activoId,
  };
}
