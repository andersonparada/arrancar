import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  CorreccionConCargaCerrada,
  SaldoInicialConCargaCerrada,
  SaldoInicialSinFechaDeInicio,
} from '../../../dominio/errores-de-saldo-inicial.js';
import { diaAnterior } from '../../../dominio/saldo-inicial-del-ciclo.js';
import type { CompraAnteriorDto, SaldoInicialDelCicloDto } from '../../dto/saldo-inicial.dto.js';
import { cicloParaLeer } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeSaldoInicial } from './cargar-saldo-inicial-del-ciclo.js';
import {
  exigirPermisosDeSaldoInicial,
  FilasDelSaldoInicial,
  saldoVigenteDe,
  type FilasDelCiclo,
} from './filas-del-saldo-inicial.js';
import { impedimentoDelCiclo } from './impedimento-del-saldo-inicial.js';

type Carga = { fechaDeInicio: string | null; cerrada: boolean };

/** La cantidad y el total de las compras anteriores de un destino. */
function resumenDe(compras: readonly CompraAnteriorDto[], destino: CompraAnteriorDto['destino']) {
  const delDestino = compras.filter((compra) => compra.destino === destino);
  const total = delDestino.reduce((suma, compra) => suma + aCentavos(compra.monto), 0);
  return { cantidad: delDestino.length, total: deCentavos(total) };
}

/**
 * El saldo inicial de un ciclo antes de escribirlo: el saldo vigente, las compras anteriores ya cargadas y, si no se puede
 * cambiar, por qué. Pide los mismos permisos que cargarlo y no escribe nada. Con la carga cerrada no da el detalle de las
 * compras, solo cuántas son y cuánto suman (P-7: el saldo ya no se puede cambiar y el detalle no evita ningún error).
 */
export class ObtenerSaldoInicialDelCiclo {
  private readonly filas: FilasDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeSaldoInicial) {
    this.filas = new FilasDelSaldoInicial(dependencias.auxiliar);
  }

  /**
   * @throws SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial si falta alguno de los dos permisos.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   */
  async ejecutar(operador: Operador, { cicloId }: { cicloId: string }): Promise<SaldoInicialDelCicloDto> {
    await exigirPermisosDeSaldoInicial(this.dependencias.permisos, operador);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.leer(operador, cicloId));
  }

  private async leer(operador: Operador, cicloId: string): Promise<SaldoInicialDelCicloDto> {
    const carga = await this.dependencias.cargaInicial.obtener(operador);
    const ciclo = await cicloParaLeer(this.dependencias.ciclos, cicloId);
    const delCiclo = await this.filas.delCiclo(cicloId);
    const impedimento = await this.impedimento(carga, { ciclo, delCiclo });
    const { fechaDeInicio, cerrada } = carga;
    const compras = await this.compras(ciclo, fechaDeInicio);
    return {
      cicloId,
      fechaDeInicio,
      corteEsperado: fechaDeInicio === null ? null : diaAnterior(fechaDeInicio),
      saldo: await this.saldo(cicloId, delCiclo),
      comprasAnteriores: cerrada ? [] : compras,
      resumenDeCompras: { ciclo: resumenDe(compras, 'ciclo'), bolsa: resumenDe(compras, 'bolsa') },
      impedimento: impedimento && { codigo: impedimento.codigo, mensaje: impedimento.message },
    };
  }

  private async impedimento(
    { fechaDeInicio, cerrada }: Carga,
    { ciclo, delCiclo }: { ciclo: Ciclo; delCiclo: FilasDelCiclo },
  ): Promise<ErrorEsperado | null> {
    if (fechaDeInicio === null) return new SaldoInicialSinFechaDeInicio();
    if (cerrada)
      return delCiclo.vigentes.length === 0 ? new SaldoInicialConCargaCerrada() : new CorreccionConCargaCerrada();
    return impedimentoDelCiclo(this.dependencias.referencias, { ciclo, filas: delCiclo.filas });
  }

  private async saldo(cicloId: string, { vigentes }: FilasDelCiclo): Promise<SaldoInicialDelCicloDto['saldo']> {
    if (vigentes.length === 0) return null;
    const { fechaDeCorte, total, renglones } = saldoVigenteDe(cicloId, vigentes);
    const conNombre = [];
    for (const renglon of renglones) {
      const rubroNombre = await this.dependencias.referencias.nombreDeRubro(renglon.rubroId);
      conNombre.push({ ...renglon, rubroNombre });
    }
    return { fechaDeCorte, total, renglones: conNombre };
  }

  private async compras(ciclo: Ciclo, fechaDeInicio: string | null) {
    if (fechaDeInicio === null) return [];
    const { id, localidadId } = ciclo.instantanea();
    const pedido = { cicloId: id.valor, localidadId, antesDe: fechaDeInicio };
    return this.dependencias.referencias.comprasAnteriores(pedido);
  }
}
