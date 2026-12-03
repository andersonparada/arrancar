import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DatoDeCobroFaltante } from '../../../dominio/cobros/errores-de-cobros.js';
import { DepositoYaAnulado } from '../../../dominio/cobros/errores-de-depositos.js';
import { datosDeDepositoDto, type DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import { RECURSO_DE_DEPOSITOS, type DependenciasDeDepositar } from './dependencias-de-depositos.js';
import { detalleDelDeposito } from './detalle-del-deposito.js';

/**
 * Anula un depósito de efectivo (§24.8-E): anula la nota en Bancos con su inverso y devuelve los recibos a pendientes de
 * depositar. El depósito queda anulado, con su motivo; nunca se borra. Deja rastro en la auditoría con el depósito
 * como estaba, en la misma transacción.
 */
export class AnularDepositoDeEfectivo {
  constructor(private readonly dependencias: DependenciasDeDepositar) {}

  /** @throws RecursoNoEncontrado, DepositoYaAnulado, DatoDeCobroFaltante (sin motivo), BancosNoDisponible */
  ejecutar(operador: Operador, { id, motivo }: { id: string; motivo: string }): Promise<DepositoConRecibosDto> {
    const texto = motivo.trim();
    if (texto === '') throw new DatoDeCobroFaltante('motivo', 'Escriba el motivo de la anulación.');
    const { unidadDeTrabajo, depositos, banco, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const deposito = await depositos.bloquear(id);
      if (deposito === null) throw new RecursoNoEncontrado('El depósito');
      if (deposito.estado === 'anulado') throw new DepositoYaAnulado();
      const fecha = await reloj.hoy(operador);
      await auditoria.registrar({
        recurso: RECURSO_DE_DEPOSITOS,
        registroId: id,
        accion: 'anular',
        anterior: datosDeDepositoDto(deposito),
        motivo: texto,
      });
      await banco.anular(operador, { depositoId: id, movimientoId: deposito.movimientoId, motivo: texto, fecha });
      await depositos.soltarRecibos(id);
      await depositos.marcarAnulado(id, { fecha, motivo: texto });
      return detalleDelDeposito(this.dependencias.lecturas, id);
    });
  }
}
