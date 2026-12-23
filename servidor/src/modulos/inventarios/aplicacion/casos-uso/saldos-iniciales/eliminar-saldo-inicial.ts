import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MetodoDeLaEmpresa } from '../../kardex/metodo-de-la-empresa.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';
import { exigirCargaAbierta } from './guardias-de-la-carga.js';
import { SaldoInicialEliminado } from '../../../dominio/eventos-contables.js';
import { datosDelSaldoInicial } from '../../kardex/eventos-contables.js';
import { RetiradorDeSaldos } from './retirador-de-saldos.js';

export class EliminarSaldoInicial {
  private readonly retirador: RetiradorDeSaldos;
  private readonly metodo: MetodoDeLaEmpresa;

  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {
    this.retirador = new RetiradorDeSaldos(dependencias);
    this.metodo = new MetodoDeLaEmpresa(dependencias);
  }

  /**
   * Quita un renglón de saldo inicial con la carga abierta (§8): deja de valer, el costo de lo posterior se recalcula
   * (causa `saldo_inicial_corregido`) y la auditoría (`eliminar`) guarda el renglón como estaba. Si era el último del
   * documento de su bodega, el documento se anula. Publica `costo_recalculado` si algo cambió.
   * @throws RecursoNoEncontrado si el renglón no existe, ya no es vigente o su bodega no se ve.
   * @throws CargaInicialCerrada, SaldosConCierres, ExistenciaNegativa si lo posterior dependía de él.
   */
  async ejecutar(operador: Operador, movimientoId: string): Promise<void> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      await publicadorEventos.publicar(await this.eliminar(operador, movimientoId));
    });
  }

  private async eliminar(operador: Operador, movimientoId: string) {
    await exigirCargaAbierta(this.dependencias, operador);
    const anterior = await this.retirador.tomar(movimientoId);
    const movimientos = await this.dependencias.almacen.movimientosDelDocumento(anterior.documentoId);
    const quitado = movimientos.find((m) => m.id === anterior.id)!;
    await this.retirador.desactivar(anterior);
    const metodo = await this.metodo.usarParaMover(operador, anterior.fechaDeCapa);
    const eventos = await this.retirador.recalcular(operador, { anterior, metodo });
    await this.retirador.cerrar(operador, anterior);
    await this.dependencias.auditoria.registrar({
      recurso: 'inventarios.saldos-iniciales',
      registroId: anterior.id,
      accion: 'eliminar',
      anterior,
    });
    return [new SaldoInicialEliminado(datosDelSaldoInicial(operador.empresaId, quitado)), ...eventos];
  }
}
