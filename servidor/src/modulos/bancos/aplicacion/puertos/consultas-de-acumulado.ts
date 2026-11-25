import type { PeriodoDeAcumulado } from '../../dominio/aprobaciones/periodo-de-acumulado.js';

/**
 * Lo ya pagado o pedido en un período, en centavos (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §3.4):
 * movimientos vigentes más solicitudes pendientes. Los nombres se comparan normalizados («Juan Pérez» = «JUAN PEREZ»).
 */
export interface ConsultasDeAcumulado {
  /** Cheques y notas de débito que piden aprobación, y solicitudes pendientes de esos dos tipos, al mismo beneficiario. */
  deUnBeneficiario(filtro: {
    beneficiario: string;
    periodo: PeriodoDeAcumulado;
    /** El movimiento que se corrige: no se suma a sí mismo. */
    excluirMovimientoId?: string;
  }): Promise<number>;
  /** Transferencias vigentes y solicitudes pendientes hacia la misma cuenta destino. */
  deUnaCuentaDestino(filtro: { cuentaDestinoId: string; periodo: PeriodoDeAcumulado }): Promise<number>;
}
