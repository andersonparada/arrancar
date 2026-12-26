import type { AvisoDePago } from './pagos/avisos-de-pago.js';

/** La siembra cerrada no detiene la planilla: solo se dice que su costo no entró. Sin cifras y en palabras del campo. */
export function avisosDeSiembrasCerradas(nombres: readonly string[]): AvisoDePago[] {
  if (nombres.length === 0) return [];
  const siembras = nombres.map((nombre) => `«${nombre}»`).join(' y ');
  const una = nombres.length === 1;
  const porque = una
    ? 'al costo de la siembra porque ya estaba cerrada'
    : 'al costo de las siembras porque ya estaban cerradas';
  const reabrir = una
    ? 'Si la reabren en Cultivos, entra a su costo'
    : 'Si las reabren en Cultivos, entra a sus costos';
  const detalle = `La mano de obra de ${siembras} no entró ${porque}: no cambia lo que ya se cosechó. ${reabrir}.`;
  return [{ codigo: 'mano_de_obra_a_variacion', detalle }];
}
