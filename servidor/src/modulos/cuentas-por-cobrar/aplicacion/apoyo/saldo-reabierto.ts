import { exigirDesdeQueCabe } from '../../dominio/saldo-reabierto.js';
import type { CabidaDeMovimientos } from '../puertos/puertos-de-castigos.js';

/** Lo que se quiere rebajar de un cargo. */
export interface Rebaja {
  cargoId: string;
  montoCentavos: number;
}

/** Desde qué día cabe lo que se rebaja de cada cargo reabierto (se suma por cargo: un movimiento no se parte). */
export async function reaperturas(
  cabida: CabidaDeMovimientos,
  rebajas: readonly Rebaja[],
  hoy: string,
): Promise<Map<string, string>> {
  const porCargo = new Map<string, number>();
  for (const { cargoId, montoCentavos } of rebajas) {
    porCargo.set(cargoId, (porCargo.get(cargoId) ?? 0) + montoCentavos);
  }
  const reabiertos = new Map<string, string>();
  for (const [cargoId, montoCentavos] of porCargo) {
    const desde = await cabida.enElCargo(cargoId, montoCentavos, hoy);
    if (desde !== null) reabiertos.set(cargoId, desde);
  }
  return reabiertos;
}

/**
 * Aplicar, cruzar, perdonar aparte y las notas no se registran con fecha anterior al día en que caben.
 * @throws FechaDeAplicacionInvalida
 */
export async function exigirQueYaCaben(
  cabida: CabidaDeMovimientos,
  rebajas: readonly Rebaja[],
  { fecha, hoy }: { fecha: string; hoy: string },
): Promise<void> {
  for (const desde of (await reaperturas(cabida, rebajas, hoy)).values()) exigirDesdeQueCabe(fecha, desde);
}
