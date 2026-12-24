import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeSaldoInicial } from '../../../dominio/saldos-iniciales/saldo-inicial.js';
import {
  dtoGuardado,
  exigirCargaAbierta,
  type DependenciasDeSaldosIniciales,
} from '../../apoyo/saldos-iniciales/dependencias-de-saldos-iniciales.js';
import { GrabadorDelSaldoInicial } from '../../apoyo/saldos-iniciales/grabador-del-saldo-inicial.js';
import { retirarElSaldoInicial } from '../../apoyo/saldos-iniciales/retiro-del-saldo-inicial.js';
import type { SaldoInicialGuardadoDto } from '../../dto/saldo-inicial.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeCorreccion {
  id: string;
  solicitud: SolicitudDeSaldoInicial;
}

const MOTIVO = 'Corrección del saldo inicial';

/**
 * Corrige un error de carga, con la carga abierta y sin movimientos: anula el anterior (auditado como `corregir`) y
 * carga el nuevo en la misma transacción. El saldo corregido tiene otro id.
 */
export class CorregirSaldoInicial extends CasoDeUsoConFuncion<PeticionDeCorreccion, SaldoInicialGuardadoDto> {
  readonly requisito = requiere('cartera');

  private readonly grabador: GrabadorDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {
    super(dependencias.guardia);
    this.grabador = new GrabadorDelSaldoInicial(dependencias);
  }

  /** @throws como al cargar, más RecursoNoEncontrado y SaldoInicialConMovimientos. */
  protected async correr(
    operador: Operador,
    { id, solicitud }: PeticionDeCorreccion,
  ): Promise<SaldoInicialGuardadoDto> {
    const { cargaInicial, saldosIniciales } = this.dependencias;
    const fechaDeInicio = await exigirCargaAbierta(cargaInicial, operador);
    await retirarElSaldoInicial(this.dependencias, operador, { id, accion: 'corregir', motivo: MOTIVO });
    const { id: nuevo, avisos } = await this.grabador.guardar(operador, solicitud, fechaDeInicio);
    return { ...(await dtoGuardado(saldosIniciales, nuevo)), avisos };
  }
}
