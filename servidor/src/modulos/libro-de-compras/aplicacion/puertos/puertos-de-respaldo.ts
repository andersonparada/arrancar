import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Una línea del recibo, con su id y lo que su factura ya sacó de su costo. */
export interface LineaDelRecibo {
  lineaId: string;
  numero: number;
  enPuente: boolean;
  costoRebajadoCentavos: number;
}

export interface RepositorioDeRespaldos {
  lineas(reciboId: string): Promise<LineaDelRecibo[]>;
  /** Marca la factura como respaldo del recibo (no tiene destino que procesarla). */
  enlazar(facturaId: string, reciboId: string): Promise<void>;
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
