import { RecursoNoEncontrado, SuperaccesoNoOpera } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CorreccionConCargaCerrada, SaldoInicialSinFechaDeInicio } from '../../../dominio/errores-de-saldo-inicial.js';
import type { RenglonValidoDeSaldoInicial } from '../../../dominio/saldo-inicial-del-ciclo.js';
import { SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial } from '../../errores-de-costos.js';
import type { SaldoInicialCargadoDto } from '../../dto/saldo-inicial.dto.js';
import type { CargaInicialDeLaEmpresa, ReferenciasDeSaldoInicial } from '../../puertos/carga-inicial.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { PermisosDelOperador } from '../../puertos/reapertura-de-activos-fijos.js';

type FilaDelSaldo = Awaited<ReturnType<AuxiliarDeCostos['deCiclo']>>['filas'][number];

const PERMISO_DE_COSTOS = 'cultivos.costos.ver';
const PERMISO_DE_CARGA = 'cultivos.ciclos.cargar-saldo-inicial';

/** Un renglón del saldo inicial que sigue vigente: su fila de carga no tiene fila contraria. */
export interface RenglonVigenteDeSaldoInicial {
  origenId: string;
  rubroId: string;
  fecha: string;
  montoCentavos: number;
}

export interface FilasDelCiclo {
  filas: { origen: string; montoCentavos: number }[];
  vigentes: RenglonVigenteDeSaldoInicial[];
}

/**
 * Cargar, corregir y quitar el saldo inicial crean o contrarían costo contable sin documento (S-3): piden `costos.ver` y
 * `cargar-saldo-inicial`.
 * @throws SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial
 */
export async function exigirPermisosDeSaldoInicial(permisos: PermisosDelOperador, operador: Operador): Promise<void> {
  if (!(await permisos.tiene(operador, PERMISO_DE_COSTOS))) throw new SinPermisoDeCostos();
  if (!(await permisos.tiene(operador, PERMISO_DE_CARGA))) throw new SinPermisoParaCargarSaldoInicial();
}

/**
 * Lo mismo, para quien va a escribir el saldo: soporte no, aunque además tenga un rol en la cuenta (importar ciclos con
 * costo al corte pasa por una ruta que sí puede usar).
 * @throws SuperaccesoNoOpera, SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial
 */
export async function exigirQuienCargaSaldoInicial(permisos: PermisosDelOperador, operador: Operador): Promise<void> {
  if (operador.esSuperacceso) throw new SuperaccesoNoOpera();
  await exigirPermisosDeSaldoInicial(permisos, operador);
}

/**
 * La fecha de inicio de la empresa, con la carga abierta: corregir lo ya cargado solo se hace antes de cerrarla.
 * @throws SaldoInicialSinFechaDeInicio si la empresa no tiene fecha de inicio.
 * @throws CorreccionConCargaCerrada si la carga ya se cerró (el ajuste se hace en Contabilidad).
 */
export async function fechaDeInicioParaCorregir(cargaInicial: CargaInicialDeLaEmpresa, operador: Operador) {
  const { fechaDeInicio, cerrada } = await cargaInicial.obtener(operador);
  if (fechaDeInicio === null) throw new SaldoInicialSinFechaDeInicio();
  if (cerrada) throw new CorreccionConCargaCerrada();
  return fechaDeInicio;
}

/**
 * Los rubros de los renglones existen y están activos.
 * @throws RecursoNoEncontrado si alguno no.
 */
export async function exigirRubrosActivos(
  referencias: ReferenciasDeSaldoInicial,
  renglones: ReadonlyArray<{ rubroId: string }>,
): Promise<void> {
  for (const { rubroId } of renglones)
    if (!(await referencias.rubroActivo(rubroId))) throw new RecursoNoEncontrado('El rubro');
}

/** El saldo inicial como lo muestra la API, con el total. */
export function saldoCargado(entrada: {
  cicloId: string;
  fechaDeCorte: string;
  renglones: ReadonlyArray<{ rubroId: string; montoCentavos: number }>;
}): SaldoInicialCargadoDto {
  const renglones = entrada.renglones.map(({ rubroId, montoCentavos }) => ({
    rubroId,
    monto: deCentavos(montoCentavos),
  }));
  const total = deCentavos(entrada.renglones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0));
  return { cicloId: entrada.cicloId, fechaDeCorte: entrada.fechaDeCorte, renglones, total };
}

/** El saldo vigente tal como estaba, con su fecha de corte y rubros. */
export function saldoVigenteDe(
  cicloId: string,
  vigentes: readonly RenglonVigenteDeSaldoInicial[],
): SaldoInicialCargadoDto {
  return saldoCargado({ cicloId, fechaDeCorte: vigentes[0]?.fecha ?? '', renglones: vigentes });
}

/**
 * Las filas del ciclo son solo de saldo inicial y cada una tiene su contraria (mismo `origenId`), con neto cero por rubro:
 * un error de apertura corregido contra la misma apertura no es costo. Sin filas también cumple. Cualquier otro movimiento,
 * aunque esté anulado, no.
 */
export function soloSaldoInicialQuitado(filas: ReadonlyArray<FilaDelSaldo>): boolean {
  if (filas.some((fila) => fila.origen !== 'saldo_inicial')) return false;
  const netos = new Map<string, number>();
  const porOrigen = new Map<string, number>();
  for (const fila of filas) {
    const centavos = aCentavos(fila.monto);
    netos.set(fila.rubroId ?? '', (netos.get(fila.rubroId ?? '') ?? 0) + centavos);
    porOrigen.set(fila.origenId, (porOrigen.get(fila.origenId) ?? 0) + centavos);
  }
  return [...netos.values(), ...porOrigen.values()].every((neto) => neto === 0);
}

/** Lo que el auxiliar de costos guarda del saldo inicial de un ciclo: filas que se agregan y se contrarían, nunca se borran. */
export class FilasDelSaldoInicial {
  constructor(private readonly auxiliar: AuxiliarDeCostos) {}

  /**
   * Las filas del ciclo (también las que no son de su saldo) y los renglones del saldo que siguen vigentes, en una sola
   * lectura.
   */
  async delCiclo(cicloId: string): Promise<FilasDelCiclo> {
    const { filas } = await this.auxiliar.deCiclo(cicloId);
    const delSaldo = filas.filter((fila) => fila.origen === 'saldo_inicial');
    const contrariados = new Set(delSaldo.filter((fila) => fila.esReversa).map((fila) => fila.origenId));
    const vigentes = delSaldo
      .filter((fila) => !fila.esReversa && !contrariados.has(fila.origenId))
      .map((fila) => ({
        origenId: fila.origenId,
        rubroId: fila.rubroId ?? '',
        fecha: fila.fecha,
        montoCentavos: aCentavos(fila.monto),
      }));
    const todas = filas.map(({ origen, monto }) => ({ origen, montoCentavos: aCentavos(monto) }));
    return { filas: todas, vigentes };
  }

  /** Una fila `saldo_inicial` por renglón, con la fecha de corte. */
  async agregar(
    ciclo: Ciclo,
    entrada: { fechaDeCorte: string; renglones: readonly RenglonValidoDeSaldoInicial[] },
  ): Promise<void> {
    const { id, empresaId, localidadId } = ciclo.instantanea();
    for (const { rubroId, montoCentavos } of entrada.renglones)
      await this.auxiliar.agregar({
        ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, parcelaId: null },
        ...{ fecha: entrada.fechaDeCorte, rubroId, montoCentavos, esReversa: false },
        origen: 'saldo_inicial',
        origenId: Identificador.nuevo().valor,
      });
  }

  /** La fila contraria de cada renglón vigente, con su misma fecha: el saldo al corte queda sin ellos. */
  async contrariar(ciclo: Ciclo, vigentes: readonly RenglonVigenteDeSaldoInicial[]): Promise<void> {
    const { id, empresaId, localidadId } = ciclo.instantanea();
    for (const { origenId, rubroId, fecha, montoCentavos } of vigentes)
      await this.auxiliar.agregar({
        ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, parcelaId: null },
        ...{ fecha, rubroId, montoCentavos: -montoCentavos, esReversa: true },
        origen: 'saldo_inicial',
        origenId,
      });
  }
}
