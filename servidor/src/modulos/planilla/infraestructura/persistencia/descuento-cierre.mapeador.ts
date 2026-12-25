import type { CierreDelDescuento } from '../../dominio/datos-de-descuento.js';
import type { descuentosProgramados } from './descuentos-programados.tablas.js';

type Fila = typeof descuentosProgramados.$inferSelect;

/** El cierre, si la fila lo trae (siempre con su causa). */
export const cierreDe = (fila: Fila): CierreDelDescuento | null =>
  fila.causaDelCierre === null
    ? null
    : { causa: fila.causaDelCierre, abonoId: fila.abonoQueCerroId, resolucionId: fila.resolucionDeCierreId };

/** Las columnas del cierre; vacías si el descuento no está cerrado. */
export const columnasDelCierre = (cierre: CierreDelDescuento | null) =>
  cierre === null
    ? { causaDelCierre: null, abonoQueCerroId: null, resolucionDeCierreId: null }
    : {
        causaDelCierre: cierre.causa,
        abonoQueCerroId: cierre.abonoId,
        resolucionDeCierreId: cierre.resolucionId ?? null,
      };
