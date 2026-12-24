/** Lo que se hace en vivo en el guion del comercio, y lo que cambian las cifras con eso. Dinero en centavos. */
import { DENOMINACIONES_EN_CENTAVOS } from '../../modulos/cuentas-por-cobrar/dominio/conteo-de-efectivo.js';
import { ARTICULOS, type ArticuloDelComercio } from './datos.js';

export const FONDO_DEL_TURNO = 20_000;
/** La venta del Mostrador, de contado y en efectivo. */
export const VENTA_EN_VIVO = [
  { codigo: 'CEM', cantidad: 2 },
  { codigo: 'FOC', cantidad: 3 },
] as const;
/** La parte que se cobra, por transferencia. */
export const COBRO_EN_VIVO = { cliente: 'Constructora Cedral (ejemplo)', monto: 100_000 } as const;
/** La compra que se registra en vivo: se copia de la hoja. Los números son ficticios. */
export const COMPRA_EN_VIVO = {
  codigo: 'CEM',
  cantidad: 10,
  serie: 'EJEMPLO',
  numero: 'VIVO-1',
  autorizacion: 'E1E1E1E1-0000-4000-8000-000000000001',
} as const;
/** Lo que la cajera cuenta de menos al cerrar. */
export const FALTANTE_AL_CONTAR = 100;

export const articuloDe = (codigo: string): ArticuloDelComercio =>
  ARTICULOS.find((articulo) => articulo.codigo === codigo)!;

export const totalDeLaVenta = (): number =>
  VENTA_EN_VIVO.reduce((total, { codigo, cantidad }) => total + articuloDe(codigo).precio * cantidad, 0);

/** Lo que la cajera cuenta al cerrar: el fondo y lo vendido, menos el faltante. */
export const contadoAlCerrar = (): number => FONDO_DEL_TURNO + totalDeLaVenta() - FALTANTE_AL_CONTAR;

export interface Billete {
  denominacionCentavos: number;
  cantidad: number;
}

/** Con qué billetes se escribe ese total: la pantalla de cierre cuenta por denominación y no tiene campo de total. */
export function desgloseDeBilletes(centavos: number): Billete[] {
  const billetes: Billete[] = [];
  let falta = centavos;
  for (const denominacionCentavos of DENOMINACIONES_EN_CENTAVOS) {
    const cantidad = Math.floor(falta / denominacionCentavos);
    if (cantidad > 0) billetes.push({ denominacionCentavos, cantidad });
    falta -= cantidad * denominacionCentavos;
  }
  return billetes;
}

/** La compra con su IVA y lo que entra a la bodega. */
export function compraEnVivo(): { total: number; aBodega: number } {
  const aBodega = articuloDe(COMPRA_EN_VIVO.codigo).costo * COMPRA_EN_VIVO.cantidad;
  return { total: (aBodega * 112) / 100, aBodega };
}

/** El margen que suma cada línea de la venta, con el IVA quitado y redondeado línea por línea. */
export const margenDeLaLinea = ({ precio, costo }: ArticuloDelComercio, cantidad: number): number =>
  Math.round((precio * cantidad * 100) / 112) - costo * cantidad;

const costoVendido = (): number =>
  VENTA_EN_VIVO.reduce((total, { codigo, cantidad }) => total + articuloDe(codigo).costo * cantidad, 0);

export interface CifrasQueCambian {
  porCobrar: number;
  porPagar: number;
  banco: number;
  existencia: number | null;
}

/** Cómo quedan las cifras del guion después de vender, cobrar, comprar y pagar la factura que esperaba. */
export function despuesDelGuion({ porCobrar, porPagar, banco, existencia }: CifrasQueCambian): CifrasQueCambian {
  const { total, aBodega } = compraEnVivo();
  return {
    porCobrar: porCobrar - COBRO_EN_VIVO.monto,
    porPagar: total,
    banco: banco + COBRO_EN_VIVO.monto - porPagar,
    existencia: existencia === null ? null : existencia - costoVendido() + aBodega,
  };
}
