import type { ModuloDeDocumentoDeVenta } from '../../../dominio/tipos-de-salida.js';

/** Lo que hay que poder ver en el módulo dueño para que un documento de venta lleve sus montos. */
export const PERMISO_DE_LOS_MONTOS: Record<ModuloDeDocumentoDeVenta, string> = {
  'libro-de-ventas': 'libro-de-ventas.documentos.ver',
  'cuentas-por-cobrar': 'cuentas-por-cobrar.ventas.ver',
};
