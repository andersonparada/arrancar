import { vistaComun } from './vista-comun';
import { vistaDeFaltaDeFactura } from './vista-de-falta-de-factura';
import { vistaDeDirectos } from './vista-de-directos';
import { vistaDePendientes } from './vista-de-pendientes';
import type { VistaDeReporte } from './vista-de-reporte';

const PROPIAS: Record<string, (respuesta: never) => VistaDeReporte> = {
  'cobrado-sin-caja-ni-banco': vistaDeDirectos,
  'efectivo-sin-depositar': vistaDePendientes,
  'ventas-pendientes-de-factura': vistaDeFaltaDeFactura,
};

/** Casi todos llegan con la forma común; los del dinero sin caja ni banco y el de las facturas pendientes la ajustan. */
export const armarVista = (clave: string, respuesta: unknown): VistaDeReporte =>
  (PROPIAS[clave] ?? vistaComun)(respuesta as never);
