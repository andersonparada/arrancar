import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import type { RenglonDePresupuesto } from '../../../dominio/renglon-de-presupuesto.js';
import type { ConsultasCiclos, RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type {
  ConsultasDePresupuesto,
  ReferenciasDePresupuesto,
  RepositorioDePresupuesto,
} from '../../puertos/presupuesto.js';
import type { SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';

/** Lo que usan los casos de uso del presupuesto. */
export interface DependenciasDePresupuesto {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  ciclos: RepositorioCiclos;
  consultasDeCiclos: ConsultasCiclos;
  repositorio: RepositorioDePresupuesto;
  consultas: ConsultasDePresupuesto;
  referencias: ReferenciasDePresupuesto;
}

/**
 * El ciclo, bloqueado, y abierto: el presupuesto se edita mientras el ciclo no esté cerrado ni anulado.
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws CicloNoAbierto si está cerrado o anulado.
 */
export async function cicloAbiertoParaPresupuesto(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
  return ciclo;
}

/**
 * Lo que el renglón nombra debe existir en la empresa.
 * @throws RecursoNoEncontrado si el rubro, el tipo de labor o el artículo no existen o el operador no los ve.
 */
export async function comprobarReferenciasDelRenglon(
  referencias: ReferenciasDePresupuesto,
  solicitud: Pick<SolicitudDeRenglon, 'rubroId' | 'tipoDeLaborId' | 'articuloId'>,
): Promise<void> {
  if (!(await referencias.rubroExiste(solicitud.rubroId))) throw new RecursoNoEncontrado('El rubro');
  if (solicitud.tipoDeLaborId && !(await referencias.tipoDeLaborExiste(solicitud.tipoDeLaborId)))
    throw new RecursoNoEncontrado('El tipo de labor');
  if (solicitud.articuloId && !(await referencias.articuloExiste(solicitud.articuloId)))
    throw new RecursoNoEncontrado('El artículo');
}

/** @throws RecursoNoEncontrado si el renglón no existe o no es del ciclo. */
export async function renglonDelCiclo(
  repositorio: RepositorioDePresupuesto,
  { cicloId, renglonId }: { cicloId: string; renglonId: string },
): Promise<RenglonDePresupuesto> {
  const renglon = await repositorio.buscar(Identificador.desde(renglonId));
  if (!renglon || renglon.instantanea().cicloId !== cicloId)
    throw new RecursoNoEncontrado('El renglón del presupuesto');
  return renglon;
}
