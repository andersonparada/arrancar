import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CargaInicialCerradaParaSaldos, FechaDeInicioSinRegistrar } from '../../../dominio/saldos-iniciales/errores.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { PlazoPorOmision } from '../../puertos/puertos-de-documentos.js';
import type {
  CargaInicial,
  FilaDeSaldoInicial,
  RepositorioDeSaldosIniciales,
} from '../../puertos/puertos-de-saldos-iniciales.js';
import type { EntornoDelAnticipoInicial } from './avisos-del-anticipo-inicial.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { saldoInicialDto, type SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';

/** El recurso con que se auditan y con que se nombran los permisos. */
export const RECURSO_DE_SALDOS_INICIALES = 'cuentas-por-cobrar.saldos-iniciales';

/** El correlativo de los cobros que no se entregan a nadie (saldo a favor inicial y cuenta de apertura). */
export const CORRELATIVO_DE_COBROS_INTERNOS = 'cuentas-por-cobrar.cobros-internos';

export interface DependenciasDeSaldosIniciales {
  guardia: GuardiaDeFunciones;
  saldosIniciales: RepositorioDeSaldosIniciales;
  cargaInicial: CargaInicial;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
  correlativos: Correlativos;
  auditoria: Auditoria;
  /** Para que el recibo de anticipo no esté dos veces. */
  cobros: Pick<RepositorioDeCobros, 'dteDeAnticipoUsado'>;
  entorno: EntornoDelAnticipoInicial;
}

/**
 * La fecha de inicio, con la carga abierta.
 * @throws FechaDeInicioSinRegistrar, CargaInicialCerradaParaSaldos
 */
export async function exigirCargaAbierta(cargaInicial: CargaInicial, operador: Operador): Promise<string> {
  const { fechaDeInicio, cerrada } = await cargaInicial.obtener(operador);
  if (fechaDeInicio === null) throw new FechaDeInicioSinRegistrar();
  if (cerrada) throw new CargaInicialCerradaParaSaldos();
  return fechaDeInicio;
}

/** @throws RecursoNoEncontrado si no existe, está anulado o es de otra empresa. */
export function exigirSaldoInicial(fila: FilaDeSaldoInicial | null): FilaDeSaldoInicial {
  if (!fila) throw new RecursoNoEncontrado('El saldo inicial');
  return fila;
}

export async function dtoGuardado(repositorio: RepositorioDeSaldosIniciales, id: string): Promise<SaldoInicialDto> {
  return saldoInicialDto(exigirSaldoInicial(await repositorio.buscar(id)));
}
