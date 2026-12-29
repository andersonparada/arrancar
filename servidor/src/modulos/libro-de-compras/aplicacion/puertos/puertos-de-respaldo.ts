import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Una línea del recibo, con su id y lo que su factura ya sacó de su costo. */
export interface LineaDelRecibo {
  lineaId: string;
  numero: number;
  enPuente: boolean;
  costoRebajadoCentavos: number;
}

/** Un recibo dentro de su factura: la línea `n` del recibo es la `primeraLinea + n - 1` de la factura. */
export interface ReciboEnLaFactura {
  reciboId: string;
  primeraLinea: number;
}

export interface RepositorioDeRespaldos {
  lineas(reciboId: string): Promise<LineaDelRecibo[]>;
  /** Marca la factura como respaldo de sus recibos (no tiene destino que procesarla). */
  enlazar(facturaId: string, recibos: readonly ReciboEnLaFactura[]): Promise<void>;
  /** La factura se anuló: sus recibos quedan libres para otra. */
  liberar(facturaId: string): Promise<void>;
  /** Saca del costo de cada línea lo que dice; con cero, la devuelve a su costo. */
  fijarRebajas(rebajas: readonly { lineaId: string; montoCentavos: number }[]): Promise<void>;
}

export interface RepartoDeLaRebaja {
  enBodegaCentavos: number;
  yaUsadoCentavos: number;
  sinRecibirCentavos: number;
}

/** Lo que los otros módulos hacen con el costo de un recibo (por el mediador; apagados no hacen nada). */
export interface VecinosDelRespaldo {
  /** Quien ya costeó las líneas lanza su error. */
  exigirCostoLibre(operador: Operador, datos: { reciboId: string; lineaIds: string[] }): Promise<void>;
  /** Inventarios rebaja lo recibido; `null` si no está activo. */
  rebajarInventario(
    operador: Operador,
    datos: {
      reciboId: string;
      facturaId: string;
      fecha: string;
      lineas: { lineaId: string; montoCentavos: number }[];
    },
  ): Promise<RepartoDeLaRebaja | null>;
  /** Inventarios deshace las rebajas de esta factura. */
  deshacerRebajas(operador: Operador, datos: { facturaId: string; motivo: string; lineaIds: string[] }): Promise<void>;
}
