/** La orden que anula un movimiento de otro módulo y la pregunta sobre la conciliación de una cuenta bancaria. */
import type { FormaDeAnulacion, OrigenDeMovimientoContrato } from './bancos.contratos.js';

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /** Anula un movimiento que creó el módulo que lo pide (cheque a la antigua o con inverso, nota con inverso); no le devuelve el aviso. */
    'bancos.anular_movimiento_de_origen': {
      datos: {
        origen: OrigenDeMovimientoContrato;
        movimientoId: string;
        motivo: string;
        fecha?: string;
        /** Bancos usa la `fecha` pedida o rechaza, sin aplicar `bancos.anulaciones.misma_fecha`. */
        fechaExacta?: true;
        /** El cheque lleva inverso aunque su mes siga abierto: lo encadenado a él ya se deshizo en otro mes. */
        conInverso?: true;
      };
      /** `fecha` es la del inverso; la del original si se anuló sin inverso. */
      respuesta: { forma: FormaDeAnulacion; inversoId: string | null; fecha: string };
    };
    /** Hasta qué fecha está conciliada la cuenta; nulo si nunca se ha conciliado. */
    'bancos.conciliada_hasta': {
      datos: { cuentaBancariaId: string };
      respuesta: { conciliadaHasta: string | null };
    };
  }
}
