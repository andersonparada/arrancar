import type { AvisoDePago } from './pagos/avisos-de-pago.js';

/** La siembra cerrada no detiene la planilla: solo se dice dónde quedó su costo. Sin cifras. */
export function avisosDeSiembrasCerradas(nombres: readonly string[]): AvisoDePago[] {
  if (nombres.length === 0) return [];
  const siembras = nombres.map((nombre) => `«${nombre}»`).join(' y ');
  const detalle = `La mano de obra de ${siembras} quedó en variación de producción porque la siembra ya estaba cerrada: no cambia lo que ya se cosechó. Si la reabren en Cultivos, entra a su costo`;
  return [{ codigo: 'mano_de_obra_a_variacion', detalle }];
}
