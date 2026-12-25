import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Novedad } from '../../../dominio/novedad.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type {
  ConsultasDeNovedades,
  DescansosDeLaPersona,
  RepositorioDeNovedades,
} from '../../puertos/puertos-de-novedades.js';
import type { RegistroDeIntervinientes, RepositorioDePlanillas } from '../../puertos/puertos-de-planillas.js';

/** Lo que usan los casos de uso de las novedades. */
export interface DependenciasDeNovedades {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  novedades: RepositorioDeNovedades;
  consultas: ConsultasDeNovedades;
  planillas: RepositorioDePlanillas;
  intervinientes: RegistroDeIntervinientes;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  descansos: DescansosDeLaPersona;
  /** Guarda lo respondido con cada clave de idempotencia (el lote del celular). */
  operaciones: RegistroDeOperaciones;
}

export const RECURSO_DE_NOVEDADES = 'planilla.novedades';

/** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
export async function novedadExistente(repositorio: RepositorioDeNovedades, id: string): Promise<Novedad> {
  const novedad = await repositorio.buscar(Identificador.desde(id));
  if (!novedad) throw new RecursoNoEncontrado('La novedad');
  return novedad;
}
