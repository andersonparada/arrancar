import type { CobradoEnLaVenta } from '../../../../core/contratos/cuentas-por-cobrar-certificacion.contratos.js';

/** Lo que el controlador sabe del usuario y el caso de uso no puede averiguar solo. */
export interface OpcionesDeRegistro {
  /** Tiene `libro-de-ventas.documentos.liquidar-sin-dinero`. */
  puedeLiquidarSinDinero?: boolean;
  /** Solo lo fija Ventas y cobros con un turno abierto; la ruta HTTP nunca lo pone. */
  conTurno?: boolean;
  /** El documento sale de la bandeja de la SAT: el tipo lo dio ella. Solo lo fija la bandeja. */
  deLaSat?: boolean;
  /** Solo la venta certificada: el dinero recibido sin ficha, que va en el evento. */
  cobradoEnLaVenta?: CobradoEnLaVenta[] | undefined;
  /** Solo la venta certificada: registrar en un mes ya declarado, con este motivo. */
  motivoDelMesDeclarado?: string | null | undefined;
  /** Solo la nota que reemplaza a una rechazada: la cartera ya tiene su abono. */
  yaEnLaCartera?: boolean | undefined;
}
