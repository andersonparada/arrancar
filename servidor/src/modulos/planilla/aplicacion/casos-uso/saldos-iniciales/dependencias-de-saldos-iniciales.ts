import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CargaInicialCerrada, SaldoInicialSinFechaDeInicio } from '../../../dominio/errores-de-saldo-inicial.js';
import type { SaldoInicial } from '../../../dominio/saldo-inicial.js';
import type { HayTrabajadores } from '../../puertos/puerto-de-hay-trabajadores.js';
import type {
  CargaInicial,
  ConfiguracionDeLaCarga,
  ConsultasDeSaldosIniciales,
  PermisoDeMontos,
  RepositorioDeSaldosIniciales,
} from '../../puertos/puertos-de-saldos-iniciales.js';

/** Lo que usan los casos de uso de los saldos iniciales de planilla. */
export interface DependenciasDeSaldosIniciales {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  repositorio: RepositorioDeSaldosIniciales;
  consultas: ConsultasDeSaldosIniciales;
  cargaInicial: CargaInicial;
  configuracion: ConfiguracionDeLaCarga;
  permisoDeMontos: PermisoDeMontos;
  trabajadores: HayTrabajadores;
}

export const RECURSO_DE_SALDOS_INICIALES = 'planilla.saldos-iniciales';

/**
 * Los saldos iniciales solo se escriben con la carga abierta (§8). La lectura de la carga toma el bloqueo compartido:
 * nadie la cierra ni cambia su fecha mientras se escribe. Devuelve la fecha de inicio de la empresa.
 * @throws SaldoInicialSinFechaDeInicio o CargaInicialCerrada si no se puede escribir.
 */
export async function exigirCargaAbierta(cargaInicial: CargaInicial, operador: Operador): Promise<string> {
  const { fechaDeInicio, cerrada } = await cargaInicial.obtener(operador);
  if (!fechaDeInicio) throw new SaldoInicialSinFechaDeInicio();
  if (cerrada) throw new CargaInicialCerrada();
  return fechaDeInicio;
}

/** @throws RecursoNoEncontrado si no existe, es de otra empresa o el operador no lo ve. */
export async function saldoInicialExistente(
  repositorio: RepositorioDeSaldosIniciales,
  id: string,
): Promise<SaldoInicial> {
  const saldo = await repositorio.buscar(Identificador.desde(id));
  if (!saldo) throw new RecursoNoEncontrado('El saldo inicial');
  return saldo;
}
