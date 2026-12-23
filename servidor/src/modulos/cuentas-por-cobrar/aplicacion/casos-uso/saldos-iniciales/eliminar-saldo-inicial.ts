import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import {
  exigirCargaAbierta,
  type DependenciasDeSaldosIniciales,
} from '../../apoyo/saldos-iniciales/dependencias-de-saldos-iniciales.js';
import { retirarElSaldoInicial } from '../../apoyo/saldos-iniciales/retiro-del-saldo-inicial.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/** Quita un saldo inicial mal cargado, con motivo, solo con la carga abierta y sin movimientos. Queda en la auditoría. */
export class EliminarSaldoInicial extends CasoDeUsoConFuncion<{ id: string; motivo: string }, void> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, CargaInicialCerradaParaSaldos, RecursoNoEncontrado, SaldoInicialConMovimientos */
  protected async correr(operador: Operador, { id, motivo }: { id: string; motivo: string }): Promise<void> {
    const limpio = motivoValido(motivo);
    await exigirCargaAbierta(this.dependencias.cargaInicial, operador);
    await retirarElSaldoInicial(this.dependencias, operador, { id, accion: 'eliminar', motivo: limpio });
  }
}
