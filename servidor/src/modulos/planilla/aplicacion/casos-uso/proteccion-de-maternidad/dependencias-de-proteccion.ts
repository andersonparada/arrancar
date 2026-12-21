import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ProteccionDeMaternidad, type ContextoDeProteccion } from '../../../dominio/proteccion-de-maternidad.js';
import {
  proponerFinDeLactancia,
  type DatosDeProteccion,
  type ReglasDeLactancia,
} from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import { ProteccionUsadaEnUnaTerminacion } from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidadDto } from '../../dto/proteccion-de-maternidad.dto.js';
import type {
  PoliticaDeProteccionDeMaternidad,
  RepositorioDeProtecciones,
} from '../../puertos/puertos-de-proteccion-de-maternidad.js';
import type { ConsultasDeTrabajadores } from '../../puertos/consultas-de-trabajadores.js';
import type { RepositorioDeRelaciones, RepositorioDeTrabajadores } from '../../puertos/repositorios-de-trabajadores.js';
import { trabajadorExistente } from '../trabajadores/dependencias-de-trabajadores.js';

/** Lo que usan los casos de uso de la protección por embarazo y lactancia. */
export interface DependenciasDeProteccion {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  trabajadores: Pick<RepositorioDeTrabajadores, 'buscar'>;
  relaciones: Pick<RepositorioDeRelaciones, 'buscar' | 'vigenteDe'>;
  /** Las fechas de fin de las relaciones de la persona, para saber si el registro ya se usó en una terminación. */
  consultas: Pick<ConsultasDeTrabajadores, 'relacionesDe'>;
  protecciones: RepositorioDeProtecciones;
  politica: PoliticaDeProteccionDeMaternidad;
}

/** Recurso de auditoría de la protección: sensible, con la existencia oculta y permanente (`modulo.ts` y la migración 0048). */
export const RECURSO_DE_PROTECCION = 'planilla.embarazo-y-lactancia';

export const PERMISO_VER_PROTECCION = 'planilla.embarazo-y-lactancia.ver';
export const PERMISO_EDITAR_PROTECCION = 'planilla.embarazo-y-lactancia.editar';

/** La protección como se muestra y como queda en la auditoría. */
export function proteccionADto(proteccion: ProteccionDeMaternidad): ProteccionDeMaternidadDto {
  const p = proteccion.instantanea();
  return {
    id: p.id.valor,
    trabajadorId: p.trabajadorId,
    relacionId: p.relacionId,
    fechaDeAviso: p.fechaDeAviso,
    fechaDeCertificacion: p.fechaDeCertificacion,
    fechaProbableDeParto: p.fechaProbableDeParto,
    fechaRealDeParto: p.fechaRealDeParto,
    fechaFinDeLactancia: p.fechaFinDeLactancia,
    fechaFinDeProteccion: p.fechaFinDeProteccion,
    protegidaHasta: proteccion.finDeLaProteccion(),
    autorizacion: p.autorizacion,
    anuladaEn: p.anuladaEn,
  };
}

/** La protección de esa persona, comprobada con la seguridad por filas. @throws RecursoNoEncontrado si no existe o no se ve. */
export async function proteccionDeLaPersona(
  dependencias: DependenciasDeProteccion,
  ids: { trabajadorId: string; proteccionId: string },
): Promise<ProteccionDeMaternidad> {
  await trabajadorExistente(dependencias.trabajadores, ids.trabajadorId);
  const proteccion = await dependencias.protecciones.buscar(ids.proteccionId);
  if (!proteccion || proteccion.instantanea().trabajadorId !== ids.trabajadorId) {
    throw new RecursoNoEncontrado('El registro');
  }
  return proteccion;
}

/** Las fechas de la relación de la protección, para validar un cambio. @throws RecursoNoEncontrado */
export async function contextoDeLaProteccion(
  dependencias: DependenciasDeProteccion,
  operador: Operador,
  proteccion: ProteccionDeMaternidad,
): Promise<ContextoDeProteccion> {
  const relacion = await dependencias.relaciones.buscar(Identificador.desde(proteccion.instantanea().relacionId));
  if (!relacion) throw new RecursoNoEncontrado('La relación laboral');
  const { fechaDeInicio, fechaDeFin } = relacion.instantanea();
  return {
    hoy: await dependencias.reloj.hoy(operador),
    relacion: { fechaDeInicio, fechaDeFin },
    lactancia: await lactanciaDeHoy(dependencias, operador),
  };
}

/** Las cifras de la lactancia de la fecha de hoy, para proponer el fin y para exigir que no baje de la ley. */
export async function lactanciaDeHoy(
  dependencias: DependenciasDeProteccion,
  operador: Operador,
): Promise<ReglasDeLactancia | null> {
  return dependencias.politica.reglasDeLactancia(operador, await dependencias.reloj.hoy(operador));
}

/**
 * Si hay parto real y no se escribió el fin de la lactancia, lo propone: los meses propuestos desde que la madre regresa a
 * sus labores (la persona lo puede cambiar, pero no por debajo de la ley).
 */
export async function conFinDeLactanciaPropuesto(
  dependencias: DependenciasDeProteccion,
  operador: Operador,
  datos: DatosDeProteccion,
): Promise<DatosDeProteccion> {
  if (datos.fechaFinDeLactancia !== null || datos.fechaRealDeParto === null) return datos;
  const reglas = await lactanciaDeHoy(dependencias, operador);
  return { ...datos, fechaFinDeLactancia: proponerFinDeLactancia(datos.fechaRealDeParto, reglas) };
}

/** Las fechas de fin de las terminaciones (no anuladas) de la persona que este registro protegía. */
async function terminacionesProtegidas(
  dependencias: DependenciasDeProteccion,
  proteccion: ProteccionDeMaternidad,
): Promise<string[]> {
  const { trabajadorId } = proteccion.instantanea();
  const relaciones = await dependencias.consultas.relacionesDe(trabajadorId);
  return relaciones
    .map(({ fechaDeFin }) => fechaDeFin)
    .filter((fecha): fecha is string => fecha !== null && proteccion.estaProtegidaEn(fecha));
}

/**
 * Un registro **usado** (la persona tiene una relación terminada, sin anular, cuya fecha de fin protegía) solo se alarga: no
 * se acorta, no se anula y no cambia su autorización. Se revisa con el registro como estaba y como quedaría.
 * @throws ProteccionUsadaEnUnaTerminacion si el cambio dejaría sin protección una fecha de fin ya usada.
 */
export async function exigirQueSigaProtegiendoLasTerminaciones(
  dependencias: DependenciasDeProteccion,
  cambio: { antes: ProteccionDeMaternidad; despues: ProteccionDeMaternidad },
): Promise<void> {
  const usadas = await terminacionesProtegidas(dependencias, cambio.antes);
  if (usadas.some((fecha) => !cambio.despues.estaProtegidaEn(fecha))) throw new ProteccionUsadaEnUnaTerminacion();
}

/**
 * La autorización judicial que ya se anotó y que sostuvo una terminación no se cambia (juzgado, expediente ni fecha): anotarla
 * por primera vez sí se puede.
 * @throws ProteccionUsadaEnUnaTerminacion
 */
export async function exigirAutorizacionSinUso(
  dependencias: DependenciasDeProteccion,
  proteccion: ProteccionDeMaternidad,
): Promise<void> {
  if (!proteccion.estaAutorizada()) return;
  if ((await terminacionesProtegidas(dependencias, proteccion)).length > 0) throw new ProteccionUsadaEnUnaTerminacion();
}

/** Una copia del registro como está, para compararlo con lo que quedaría tras un cambio. */
export const copiaDe = (proteccion: ProteccionDeMaternidad): ProteccionDeMaternidad =>
  ProteccionDeMaternidad.reconstruir(proteccion.instantanea());
