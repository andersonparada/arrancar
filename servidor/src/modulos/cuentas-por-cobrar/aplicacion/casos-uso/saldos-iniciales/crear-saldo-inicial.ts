import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeSaldoInicial } from '../../../dominio/saldos-iniciales/saldo-inicial.js';
import {
  dtoGuardado,
  exigirCargaAbierta,
  type DependenciasDeSaldosIniciales,
} from '../../apoyo/saldos-iniciales/dependencias-de-saldos-iniciales.js';
import { GrabadorDelSaldoInicial } from '../../apoyo/saldos-iniciales/grabador-del-saldo-inicial.js';
import type { SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/**
 * Carga un saldo inicial de clientes (§8.9 de cartera): un documento que seguía por cobrar en el sistema anterior, o un
 * saldo a favor. Solo con fecha de inicio y la carga abierta. No audita (es un alta) ni publica eventos: Contabilidad
 * toma los saldos de apertura de su propio asiento. Cada fila del Excel pasa por aquí.
 */
export class CrearSaldoInicial extends CasoDeUsoConFuncion<SolicitudDeSaldoInicial, SaldoInicialDto> {
  readonly requisito = requiere('cartera');

  private readonly grabador: GrabadorDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {
    super(dependencias.guardia);
    this.grabador = new GrabadorDelSaldoInicial(dependencias);
  }

  /** @throws FechaDeInicioSinRegistrar, CargaInicialCerradaParaSaldos y los del dominio de saldos iniciales. */
  protected async correr(operador: Operador, solicitud: SolicitudDeSaldoInicial): Promise<SaldoInicialDto> {
    const { cargaInicial, saldosIniciales } = this.dependencias;
    const fechaDeInicio = await exigirCargaAbierta(cargaInicial, operador);
    const id = await this.grabador.guardar(operador, solicitud, fechaDeInicio);
    return dtoGuardado(saldosIniciales, id);
  }
}
