import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { avisosDeTrabajador, type AvisoDeTrabajador } from '../../../dominio/avisos-de-trabajador.js';
import { avisosDeContratoDeLaFicha } from './avisos-de-la-ficha.js';
import type { Condicion } from '../../../dominio/condicion.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import type { AvisosDeCondicion } from '../../avisos-de-condicion.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type { ConsultaDeProteccionDeMaternidad } from '../../puertos/puertos-de-proteccion-de-maternidad.js';
import type { ConsultasPuestos } from '../../puertos/consultas-puestos.js';
import type { PreparadorDeCondicion } from '../../preparador-de-condicion.js';
import { proyectarMontosDeCondicion, proyectarTrabajador } from '../../proyector-de-trabajadores.js';
import type { ConsultasDeTrabajadores } from '../../puertos/consultas-de-trabajadores.js';
import type { ConsultasDeTerceros, PoliticaDeTrabajadores, UsoDePlanilla } from '../../puertos/puertos-de-la-ficha.js';
import type {
  RepositorioDeCondiciones,
  RepositorioDeRelaciones,
  RepositorioDeTrabajadores,
} from '../../puertos/repositorios-de-trabajadores.js';

/** Lo que usan los casos de uso de trabajadores, relaciones y condiciones. */
export interface DependenciasDeTrabajadores {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Pick<Correlativos, 'siguiente'>;
  trabajadores: RepositorioDeTrabajadores;
  relaciones: RepositorioDeRelaciones;
  condiciones: RepositorioDeCondiciones;
  consultas: ConsultasDeTrabajadores;
  terceros: ConsultasDeTerceros;
  preparador: PreparadorDeCondicion;
  avisosDeCondicion: AvisosDeCondicion;
  uso: UsoDePlanilla;
  /** El candado de la persona: quien escribe su relación no pisa a otro que la escribe a la vez. */
  bloquearPersonas: (trabajadorIds: string[]) => Promise<void>;
  /** Quién tiene una protección registrada, sin abrir el dato (solo un sí o un no por persona). */
  proteccion: ConsultaDeProteccionDeMaternidad;
  politica: PoliticaDeTrabajadores;
  /** Para saber la naturaleza de la labor del puesto (de ella salen la antigüedad y el contrato que se propone). */
  puestos: Pick<ConsultasPuestos, 'obtener'>;
  /** Las cifras de la ley con vigencia (el aviso del contrato verbal lee `contrato_verbal_dias_max`). */
  cifras: Pick<LectorDeCifras, 'parametro'>;
}

export const RECURSO_DE_TRABAJADORES = 'planilla.trabajadores';
export const RECURSO_DE_CONDICIONES = 'planilla.condiciones';

/** @throws RecursoNoEncontrado si no existe, es de otra empresa o el operador no lo ve. */
export async function trabajadorExistente(
  repositorio: Pick<RepositorioDeTrabajadores, 'buscar'>,
  id: string,
): Promise<Trabajador> {
  const trabajador = await repositorio.buscar(Identificador.desde(id));
  if (!trabajador) throw new RecursoNoEncontrado('El trabajador');
  return trabajador;
}

/** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
export async function condicionExistente(repositorio: RepositorioDeCondiciones, id: string): Promise<Condicion> {
  const condicion = await repositorio.buscar(Identificador.desde(id));
  if (!condicion) throw new RecursoNoEncontrado('La condición');
  return condicion;
}

/** La persona dueña de la condición. @throws RecursoNoEncontrado si no existe o el operador no la ve. */
export async function trabajadorDeLaCondicion(
  dependencias: Pick<DependenciasDeTrabajadores, 'relaciones' | 'trabajadores'>,
  condicion: Condicion,
): Promise<Trabajador> {
  const relacion = await dependencias.relaciones.buscar(Identificador.desde(condicion.instantanea().relacionId));
  if (!relacion) throw new RecursoNoEncontrado('La relación laboral');
  return trabajadorExistente(dependencias.trabajadores, relacion.instantanea().trabajadorId);
}

/** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
export async function relacionExistente(
  repositorio: RepositorioDeRelaciones,
  trabajadorId: string,
): Promise<RelacionLaboral> {
  const relacion = await repositorio.ultimaDe(trabajadorId);
  if (!relacion) throw new RecursoNoEncontrado('La relación laboral');
  return relacion;
}

/**
 * La persona con sus relaciones y condiciones como la ve quien pide: sin montos ni cuenta completa si no tiene el
 * permiso, y con sus avisos.
 */
export async function fichaDe(
  dependencias: Pick<DependenciasDeTrabajadores, 'consultas' | 'reloj' | 'cifras' | 'politica' | 'uso'>,
  operador: Operador,
  { trabajadorId, vista }: { trabajadorId: string; vista: VistaDelTrabajador },
): Promise<FichaDeTrabajador> {
  const { consultas, reloj } = dependencias;
  const trabajador = await consultas.obtener(trabajadorId);
  const relaciones = await consultas.relacionesDe(trabajadorId);
  const condiciones = await consultas.condicionesDe(trabajadorId);
  const hoy = await reloj.hoy(operador);
  return {
    trabajador: proyectarTrabajador(trabajador, vista),
    relaciones,
    condiciones: condiciones.map((condicion) => proyectarMontosDeCondicion(condicion, vista)),
    avisos: [
      ...avisosDeTrabajador(trabajador, relaciones, hoy),
      ...(await avisoDeEmbargoAnterior(dependencias.uso, { trabajadorId, relaciones })),
      ...(await avisosDeContratoDeLaFicha(
        { relaciones, condiciones, hoy, diasParaPagarElFiniquito: await diasParaPagar(dependencias, operador) },
        dependencias.cifras,
      )),
    ],
  };
}

/** La persona con una relación vigente y un embargo de una anterior: qué hacer según el caso (PL-8f, decisión 4 y cuarta revisión). */
async function avisoDeEmbargoAnterior(
  uso: Pick<DependenciasDeTrabajadores['uso'], 'embargoDeUnaRelacionAnterior'>,
  datos: { trabajadorId: string; relaciones: readonly { fechaDeInicio: string; fechaDeFin: string | null }[] },
): Promise<AvisoDeTrabajador[]> {
  const vigente = datos.relaciones.find(({ fechaDeFin }) => fechaDeFin === null);
  if (vigente === undefined) return [];
  const casos = await uso.embargoDeUnaRelacionAnterior(datos.trabajadorId, vigente.fechaDeInicio);
  return casos.map((caso) =>
    caso === 'vigente'
      ? 'embargo_vigente_de_una_relacion_anterior'
      : 'embargo_terminado_con_saldo_de_una_relacion_anterior',
  );
}

const diasParaPagar = (dependencias: Pick<DependenciasDeTrabajadores, 'politica'>, operador: Operador) =>
  dependencias.politica.diasParaPagarElFiniquito(operador);

/** La ficha como se guarda en la auditoría: con montos (se muestran solo a quien los puede ver) y la cuenta enmascarada. */
export async function fichaParaAuditar(
  dependencias: Pick<DependenciasDeTrabajadores, 'consultas'>,
  trabajadorId: string,
): Promise<{ trabajador: unknown; relaciones: unknown; condiciones: unknown }> {
  const { consultas } = dependencias;
  const trabajador = proyectarTrabajador(await consultas.obtener(trabajadorId), { verCuenta: false });
  return {
    trabajador,
    relaciones: await consultas.relacionesDe(trabajadorId),
    condiciones: await consultas.condicionesDe(trabajadorId),
  };
}
