import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import '../../core/contratos/bancos.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  MedioDeBancos,
  OrdenesDeDevolucionAlBanco,
  PagoDeDevolucion,
} from '../aplicacion/puertos/puertos-de-devoluciones.js';
import { BancosNoDisponible } from '../dominio/cobros/errores-de-cobros.js';

const MODULO_DE_ORIGEN = 'cuentas-por-cobrar';

const conceptos = (montoCentavos: number) => [{ claveDeSistema: 'devolucion_a_cliente' as const, montoCentavos }];

/** Sin Bancos la orden no tiene quien la atienda: se responde con el error propio de la cartera. */
async function conBancos<R>(orden: () => Promise<R>): Promise<R> {
  try {
    return await orden();
  } catch (error) {
    if (error instanceof ModuloNoDisponible) throw new BancosNoDisponible();
    throw error;
  }
}

/** Las órdenes a Bancos de la devolución de un saldo a favor, por el mediador: este módulo no importa nada del otro. */
export class OrdenesDeDevolucionAlBancoEnMediador implements OrdenesDeDevolucionAlBanco {
  emitirCheque(operador: Operador, pago: PagoDeDevolucion & { chequeraId: string; noNegociable: boolean }) {
    return conBancos(() =>
      mediador.enviar(operador, 'bancos.emitir_cheque_de_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: pago.devolucionId },
        chequeraId: pago.chequeraId,
        fecha: pago.fecha,
        montoCentavos: pago.montoCentavos,
        beneficiario: pago.beneficiario,
        noNegociable: pago.noNegociable,
        conceptos: conceptos(pago.montoCentavos),
      }),
    );
  }

  registrarNota(operador: Operador, pago: PagoDeDevolucion & { cuentaBancariaId: string; referencia: string | null }) {
    return conBancos(() =>
      mediador.enviar(operador, 'bancos.registrar_nota_de_origen', {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: pago.devolucionId },
        cuentaBancariaId: pago.cuentaBancariaId,
        tipo: 'debito',
        fecha: pago.fecha,
        montoCentavos: pago.montoCentavos,
        beneficiario: pago.beneficiario,
        conceptos: conceptos(pago.montoCentavos),
        ...(pago.referencia !== null && { referencia: pago.referencia }),
      }),
    );
  }

  async anular(
    operador: Operador,
    anulacion: { documentoId: string; movimientoId: string; motivo: string; fecha: string },
  ): Promise<void> {
    const { documentoId, ...datos } = anulacion;
    const origen = { modulo: MODULO_DE_ORIGEN, documentoId };
    await conBancos(() => mediador.enviar(operador, 'bancos.anular_movimiento_de_origen', { origen, ...datos }));
  }

  /** Solo cuentas en quetzales y de depósito: la cartera no maneja otra moneda. */
  async medios(operador: Operador, fecha: string) {
    const { cuentas } = await conBancos(() => mediador.enviar(operador, 'bancos.medios_de_pago', { fecha }));
    const enQuetzales = cuentas.filter(({ moneda, tipo }) => moneda === 'GTQ' && tipo !== 'tarjeta_de_credito');
    const chequeras: MedioDeBancos[] = enQuetzales.flatMap((cuenta) =>
      cuenta.chequeras
        .filter(({ siguienteNumero }) => siguienteNumero !== null)
        .map(({ chequeraId, siguienteNumero }) => ({
          id: chequeraId,
          nombre: `${cuenta.nombre}: cheque ${siguienteNumero} (saldo Q${deCentavos(cuenta.saldoCentavos)})`,
        })),
    );
    return { cuentas: enQuetzales.map((c) => ({ id: c.cuentaBancariaId, nombre: c.nombre })), chequeras };
  }
}
