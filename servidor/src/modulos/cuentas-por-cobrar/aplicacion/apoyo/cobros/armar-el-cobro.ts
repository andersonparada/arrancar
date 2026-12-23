import type { CobroNuevo } from '../../../dominio/cobros/cobro.js';
import type { NumeroDeRecibo } from '../../puertos/puertos-de-cobros.js';
import type { PeticionDeCobro } from './peticion-de-cobro.js';
import type { CobroRevisado } from './revisor-del-cobro.js';

export interface PiezasDelCobro {
  pedido: PeticionDeCobro;
  revisado: CobroRevisado;
  cobroId: string;
  /** El movimiento de Bancos (el del depósito o el de la nota ligada), si lo hay. */
  movimientoId: string | null;
  numero: NumeroDeRecibo;
  saldos: { saldoAnteriorCentavos: number; saldoNuevoCentavos: number };
}

/** El cobro como se guarda: lo pedido y revisado, el recibo numerado y el movimiento de Bancos. */
export function armarElCobro({ pedido, revisado, cobroId, movimientoId, numero, saldos }: PiezasDelCobro): CobroNuevo {
  return {
    ...revisado.medio,
    ...saldos,
    claseDeRecibo: revisado.clase,
    grupoDePagoId: null,
    id: cobroId,
    clienteId: pedido.clienteId,
    numeracionId: numero.numeracionId,
    numero: numero.numero,
    anioDeNumero: numero.anio,
    numeroImpreso: numero.numeroImpreso,
    forma: pedido.forma,
    fecha: revisado.fecha,
    montoCentavos: revisado.dinero.montoCentavos,
    movimientoId,
    anticipo: revisado.anticipo,
  };
}
