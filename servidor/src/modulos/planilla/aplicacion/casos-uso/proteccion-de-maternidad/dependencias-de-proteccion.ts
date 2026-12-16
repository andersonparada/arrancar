import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ProteccionDeMaternidad } from '../../../dominio/proteccion-de-maternidad.js';
import { proponerFinDeLactancia, type DatosDeProteccion } from '../../../dominio/reglas-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidadDto } from '../../dto/proteccion-de-maternidad.dto.js';
import type {
  PoliticaDeProteccionDeMaternidad,
  RepositorioDeProtecciones,
} from '../../puertos/puertos-de-proteccion-de-maternidad.js';
import type { RepositorioDeRelaciones, RepositorioDeTrabajadores } from '../../puertos/repositorios-de-trabajadores.js';
import { trabajadorExistente } from '../trabajadores/dependencias-de-trabajadores.js';

/** Lo que usan los casos de uso de la protección por embarazo y lactancia. */
export interface DependenciasDeProteccion {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  trabajadores: Pick<RepositorioDeTrabajadores, 'buscar'>;
  relaciones: Pick<RepositorioDeRelaciones, 'buscar' | 'vigenteDe'>;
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
): Promise<{ hoy: string; relacion: { fechaDeInicio: string; fechaDeFin: string | null } }> {
  const relacion = await dependencias.relaciones.buscar(Identificador.desde(proteccion.instantanea().relacionId));
  if (!relacion) throw new RecursoNoEncontrado('La relación laboral');
  const { fechaDeInicio, fechaDeFin } = relacion.instantanea();
  return { hoy: await dependencias.reloj.hoy(operador), relacion: { fechaDeInicio, fechaDeFin } };
}

/** Si hay parto real y no se escribió el fin de la lactancia, lo propone: `meses` después del parto (la persona lo puede cambiar). */
export async function conFinDeLactanciaPropuesto(
  dependencias: DependenciasDeProteccion,
  operador: Operador,
  datos: DatosDeProteccion,
): Promise<DatosDeProteccion> {
  if (datos.fechaFinDeLactancia !== null || datos.fechaRealDeParto === null) return datos;
  const meses = await dependencias.politica.mesesDeLactancia(operador, datos.fechaRealDeParto);
  return { ...datos, fechaFinDeLactancia: proponerFinDeLactancia(datos.fechaRealDeParto, meses) };
}
