import { ReciboDeSobra, SinReciboBajoElMinimo } from './errores-del-tope-del-deposito.js';

/** Un recibo marcado en el depósito. En centavos. */
export interface ReciboMarcado {
  numeroImpreso: string | null;
  montoCentavos: number;
}

export interface LoQueSeLleva {
  fecha: string;
  montoSinReciboCentavos: number;
  totalCentavos: number;
  recibos: readonly ReciboMarcado[];
}

/**
 * De los recibos marcados puede quedar sin depositar lo ya gastado de ellos (`base`, el resto negativo de la fecha) y,
 * además, dinero que sigue guardado, mientras sea menos que el recibo más pequeño: si alcanza para quitar un recibo
 * entero, ese sobra. Sin recibos marcados no se baja de `base`.
 * @throws ReciboDeSobra, SinReciboBajoElMinimo
 */
export function exigirQueNoSobreUnRecibo(baseCentavos: number, deposito: LoQueSeLleva): void {
  const { fecha, montoSinReciboCentavos, totalCentavos, recibos } = deposito;
  const sinMeta = baseCentavos - montoSinReciboCentavos;
  if (sinMeta <= 0) return;
  if (recibos.length === 0) throw new SinReciboBajoElMinimo(fecha, baseCentavos);
  const menor = recibos.reduce((uno, otro) => (otro.montoCentavos < uno.montoCentavos ? otro : uno));
  if (sinMeta >= menor.montoCentavos) throw new ReciboDeSobra(totalCentavos, menor);
}
