import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Conciliacion } from '../../../dominio/conciliacion.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import type { ConsultasDeCortes } from '../../puertos/cortes-de-tarjeta.js';
import type { ConsultasConciliaciones } from '../../puertos/consultas-conciliaciones.js';
import type { PoliticaDeEstadoDeCuenta } from '../../puertos/politica-de-estado-de-cuenta.js';
import type { ConciliacionDto } from '../../dto/conciliacion.dto.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';
import type { RepositorioConciliaciones } from '../../puertos/repositorio-conciliaciones.js';

/** Lo que usan los casos de uso de las conciliaciones. */
export interface DependenciasDeConciliaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioConciliaciones;
  consultas: ConsultasConciliaciones;
  consultasMovimientos: ConsultasMovimientos;
  auditoria: Auditoria;
  reloj: Reloj;
  documentos: DocumentosProtegidos;
  politicaDeEstadoDeCuenta: PoliticaDeEstadoDeCuenta;
  /** Los cortes de las tarjetas: una tarjeta se concilia por corte. */
  cortes: ConsultasDeCortes;
  /** La fecha de inicio de la empresa: fija el mes de la primera conciliación de una cuenta con saldo del banco. */
  cargaInicial: CargaInicial;
}

/** Recurso dueño de los estados de cuenta: solo se sirven desde la ruta de las conciliaciones, con su permiso. */
export const RECURSO_DE_ESTADOS_DE_CUENTA = 'bancos.conciliaciones';

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function conciliacionExistente(repositorio: RepositorioConciliaciones, id: string): Promise<Conciliacion> {
  const conciliacion = await repositorio.buscar(Identificador.desde(id));
  if (!conciliacion) throw new RecursoNoEncontrado('La conciliación');
  return conciliacion;
}

/**
 * La busca y la bloquea hasta el fin de la transacción.
 * @throws RecursoNoEncontrado si no existe o no es de la empresa.
 */
export async function conciliacionBloqueada(repositorio: RepositorioConciliaciones, id: string): Promise<Conciliacion> {
  const conciliacion = await repositorio.bloquear(Identificador.desde(id));
  if (!conciliacion) throw new RecursoNoEncontrado('La conciliación');
  return conciliacion;
}

/** El documento de la conciliación (con el cálculo en vivo); pasa la fecha de inicio de la empresa a la consulta. */
export async function documentoDeLaConciliacion(
  operador: Operador,
  dependencias: Pick<DependenciasDeConciliaciones, 'consultas' | 'cargaInicial'>,
  conciliacionId: string,
): Promise<ConciliacionDto> {
  const { fechaDeInicio } = await dependencias.cargaInicial.obtener(operador);
  return dependencias.consultas.obtener(conciliacionId, fechaDeInicio);
}
