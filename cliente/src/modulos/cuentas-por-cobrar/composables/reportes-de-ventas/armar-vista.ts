import { vistaComun } from './vista-comun';
import { vistaDeDirectos } from './vista-de-directos';
import { vistaDePendientes } from './vista-de-pendientes';
import type { VistaDeReporte } from './vista-de-reporte';

const PROPIAS: Record<string, (respuesta: never) => VistaDeReporte> = {
  'cobrado-sin-caja-ni-banco': vistaDeDirectos,
  'efectivo-sin-depositar': vistaDePendientes,
};

/** Casi todos llegan con la forma común; los dos del dinero sin caja ni banco tienen la suya. */
export const armarVista = (clave: string, respuesta: unknown): VistaDeReporte =>
  (PROPIAS[clave] ?? vistaComun)(respuesta as never);
