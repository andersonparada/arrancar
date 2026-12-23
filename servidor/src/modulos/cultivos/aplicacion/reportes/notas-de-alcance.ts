import type { VistaDeReporte } from '../dto/reporte.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';

/** Los avisos de «solo incluye lo que usted ve» de los reportes que leen Inventarios o Ventas con su seguridad (S-14). */
export function notasDeAlcance(definicion: DefinicionDeReporte, vista: VistaDeReporte): string[] {
  const alcances = definicion.alcances ?? [];
  return [
    ...(alcances.includes('bodegas') && !vista.veTodasLasBodegas ? ['Solo incluye las bodegas que usted ve.'] : []),
    ...(alcances.includes('cajas') && !vista.veTodasLasCajas && vista.ventas !== 'modulo_apagado'
      ? ['Solo incluye las ventas de las cajas que usted ve.']
      : []),
  ];
}
