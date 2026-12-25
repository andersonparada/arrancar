/**
 * Pagar a un proveedor «Del dinero guardado de las ventas» (CXC-DG-G, `diseno-dinero-guardado-salidas-y-conteo.md` §30).
 * Cuentas por pagar ordena la salida y, al anular el pago, ordena devolverla: las dos son órdenes dentro de la misma
 * transacción, así que si no se puede, no queda nada. El dinero va en centavos enteros (quetzales).
 */

export interface SalidaParaProveedor {
  pagoDeProveedorId: string;
  /** La fecha del pago. */
  fecha: string;
  montoCentavos: number;
  entregadoA: string;
  /** Lo que escribió la persona; con una fecha anterior a hoy es obligatorio. */
  motivo: string | null;
}

/** Sin fecha: el efectivo vuelve siempre hoy. */
export interface DevolucionDeProveedor {
  pagoDeProveedorId: string;
  montoCentavos: number;
  motivo: string;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'cuentas-por-cobrar.sacar_para_proveedor': { datos: SalidaParaProveedor; respuesta: { salidaId: string } };
    'cuentas-por-cobrar.devolver_de_proveedor': { datos: DevolucionDeProveedor; respuesta: { salidaId: string } };
  }
}

export {};
