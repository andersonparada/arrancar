import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelDepositoCambiado } from '../../../dominio/conteos/papeles-atrasados.js';
import { DatoDeCobroFaltante } from '../../../dominio/cobros/errores-de-cobros.js';
import { DepositoYaAnulado } from '../../../dominio/cobros/errores-de-depositos.js';
import type { DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import type { DependenciasDeDepositar } from '../../apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import { revertirElDeposito } from '../../apoyo/depositos-de-efectivo/revertir-el-deposito.js';
import { detalleDelDeposito } from '../../apoyo/depositos-de-efectivo/detalle-del-deposito.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * Anula un depósito de efectivo (§24.8-E): anula la nota en Bancos con su inverso y devuelve los recibos a pendientes de
 * depositar. El depósito queda anulado, con su motivo; nunca se borra. Deja rastro en la auditoría con el depósito
 * como estaba, en la misma transacción.
 */
export class AnularDepositoDeEfectivo extends CasoDeUsoConFuncion<
  { id: string; motivo: string },
  DepositoConRecibosDto
> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular un depósito no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeDepositar) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, DepositoYaAnulado, DatoDeCobroFaltante (sin motivo), BancosNoDisponible */
  protected async correr(
    operador: Operador,
    { id, motivo }: { id: string; motivo: string },
  ): Promise<DepositoConRecibosDto> {
    const texto = motivo.trim();
    if (texto === '') throw new DatoDeCobroFaltante('motivo', 'Escriba el motivo de la anulación.');
    const deposito = await this.dependencias.depositos.bloquear(id);
    if (deposito === null) throw new RecursoNoEncontrado('El depósito');
    if (deposito.estado === 'anulado') throw new DepositoYaAnulado();
    await revertirElDeposito(this.dependencias, operador, { deposito, motivo: texto });
    const ajustes = await this.dependencias.ajustesDeConteo.desde(deposito.fecha);
    const anotadoEn = await this.dependencias.depositos.anotadoEn(id);
    const avisos = avisosDelDepositoCambiado({ fecha: deposito.fecha, anotadoEn }, ajustes);
    return { ...(await detalleDelDeposito(this.dependencias.lecturas, id)), avisos };
  }
}
