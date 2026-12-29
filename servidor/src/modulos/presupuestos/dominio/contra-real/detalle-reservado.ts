import type { Fuentes } from './entrada.js';
import type { ContraRealDto, RealSinRubro, SeccionDelReporte } from './salida.js';

/** El permiso de ver aquello de donde sale cada detalle. */
const PERMISO_DE_LA_FUENTE = {
  contabilidad: 'contabilidad.reportes.ver',
  libro: 'libro-de-compras.documentos.ver',
} as const;

interface Lector {
  fuentes: Fuentes;
  permisos: ReadonlySet<string>;
}

function fuenteDe({ mide }: SeccionDelReporte, fuentes: Fuentes): keyof typeof PERMISO_DE_LA_FUENTE {
  const fuente = mide === 'solo_dinero' ? null : fuentes[mide];
  return fuente ?? 'libro';
}

function segunPermiso(fila: RealSinRubro | null, permitido: boolean): RealSinRubro | null {
  return !fila || permitido ? fila : { ...fila, detalle: [], detalleOculto: true };
}

/**
 * El detalle por cuenta o por concepto de lo que no tiene rubro exige, además de ver presupuestos, el permiso de su
 * módulo (§13 del diseño). Los totales sí se entregan.
 */
export function ocultarDetalles(reporte: ContraRealDto, { fuentes, permisos }: Lector): ContraRealDto {
  const puede = (fuente: keyof typeof PERMISO_DE_LA_FUENTE) => permisos.has(PERMISO_DE_LA_FUENTE[fuente]);
  return {
    ...reporte,
    secciones: reporte.secciones.map((seccion) => ({
      ...seccion,
      sinRubro: segunPermiso(seccion.sinRubro, puede(fuenteDe(seccion, fuentes))),
    })),
    costoDeLoVendido: segunPermiso(reporte.costoDeLoVendido, puede('contabilidad')),
  };
}
