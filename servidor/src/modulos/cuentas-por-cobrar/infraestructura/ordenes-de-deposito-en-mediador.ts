import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  AnulacionDeDepositoEnBancos,
  DepositoDeEfectivoPorRegistrar,
  OrdenesDeDepositoAlBanco,
} from '../aplicacion/puertos/puertos-de-depositos.js';
import { BancosNoDisponible } from '../dominio/cobros/errores-de-cobros.js';

const MODULO_DE_ORIGEN = 'cuentas-por-cobrar';
const BENEFICIARIO = 'Depósito de efectivo cobrado';

/** Las órdenes a Bancos del depósito de efectivo directo, por el mediador: este módulo no importa nada del otro. */
export class OrdenesDeDepositoAlBancoEnMediador implements OrdenesDeDepositoAlBanco {
  async registrar(operador: Operador, deposito: DepositoDeEfectivoPorRegistrar): Promise<{ movimientoId: string }> {
    try {
      const { movimientoId } = await mediador.enviar(operador, 'bancos.registrar_nota_de_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: deposito.depositoId },
        cuentaBancariaId: deposito.cuentaBancariaId,
        tipo: 'credito',
        fecha: deposito.fecha,
        montoCentavos: deposito.montoCentavos,
        beneficiario: BENEFICIARIO,
        conceptos: [{ claveDeSistema: 'deposito_de_efectivo_cobrado', montoCentavos: deposito.montoCentavos }],
        ...(deposito.referencia !== null && { referencia: deposito.referencia }),
      });
      return { movimientoId };
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new BancosNoDisponible();
      throw error;
    }
  }

  async anular(operador: Operador, anulacion: AnulacionDeDepositoEnBancos): Promise<{ fecha: string }> {
    try {
      const { fecha } = await mediador.enviar(operador, 'bancos.anular_movimiento_de_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: anulacion.depositoId },
        movimientoId: anulacion.movimientoId,
        motivo: anulacion.motivo,
        fecha: anulacion.fecha,
        ...(anulacion.fechaExacta && { fechaExacta: true as const }),
      });
      return { fecha };
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new BancosNoDisponible();
      throw error;
    }
  }
}
