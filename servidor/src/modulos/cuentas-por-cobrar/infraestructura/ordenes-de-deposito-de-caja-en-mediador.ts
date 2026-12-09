import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  NotaDeDepositoDeCajaPorRegistrar,
  OrdenDeDepositoDeCajaAlBanco,
} from '../aplicacion/puertos/puertos-de-deposito-de-caja.js';
import { BancosNoDisponible } from '../dominio/cobros/errores-de-cobros.js';

const MODULO_DE_ORIGEN = 'cuentas-por-cobrar';
const BENEFICIARIO = 'Depósito de caja';

/** La orden a Bancos del depósito de un turno, por el mediador: este módulo no importa nada del otro. */
export class OrdenDeDepositoDeCajaEnMediador implements OrdenDeDepositoDeCajaAlBanco {
  async ligar(
    operador: Operador,
    ligadura: { movimientoDeCajaId: string; movimientoDeBancoId: string },
  ): Promise<void> {
    try {
      await mediador.enviar(operador, 'bancos.ligar_nota_de_credito_al_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: ligadura.movimientoDeCajaId },
        movimientoId: ligadura.movimientoDeBancoId,
      });
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new BancosNoDisponible();
      throw error;
    }
  }

  async registrar(operador: Operador, nota: NotaDeDepositoDeCajaPorRegistrar): Promise<{ movimientoId: string }> {
    try {
      const { movimientoId } = await mediador.enviar(operador, 'bancos.registrar_nota_de_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: nota.movimientoDeCajaId },
        cuentaBancariaId: nota.cuentaBancariaId,
        tipo: 'credito',
        fecha: nota.fecha,
        montoCentavos: nota.montoCentavos,
        beneficiario: BENEFICIARIO,
        conceptos: [{ claveDeSistema: 'deposito_de_efectivo_cobrado', montoCentavos: nota.montoCentavos }],
        ...(nota.referencia !== null && { referencia: nota.referencia }),
      });
      return { movimientoId };
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new BancosNoDisponible();
      throw error;
    }
  }
}
