import { cumpleModulos, type RequisitoDeModulos } from '@/modulos/core/acceso/requisito-de-modulos';

/** Sin ninguno de estos módulos una factura no tiene a dónde ir: no se ofrece registrarla ni cargar el archivo de la SAT. */
export const CON_DESTINO_DE_COMPRA: RequisitoDeModulos = {
  conAlgunModulo: ['cuentas-por-pagar', 'caja-chica', 'cuentas-por-liquidar'],
};

/** «Compras ya pagadas» encendida es por sí sola un destino: no depende de ningún otro módulo. */
export const hayDestinosDeCompra = (moduloActivo: (clave: string) => boolean, conComprasPagadas = false): boolean =>
  conComprasPagadas || cumpleModulos(CON_DESTINO_DE_COMPRA, moduloActivo);
