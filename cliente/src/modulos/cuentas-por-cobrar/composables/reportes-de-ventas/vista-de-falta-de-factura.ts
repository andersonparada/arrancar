import type { ReporteDeVentas } from '../../servicios/reportes-de-ventas.api';
import { vistaComun } from './vista-comun';
import type { VistaDeReporte } from './vista-de-reporte';

/** La nota con que el servidor avisa que no hay nada; aquí se dice como estado vacío. */
const VACIO = 'No hay ventas pendientes de factura a esa fecha.';

/** Venta, fecha, estado y monto pendiente: lo demás se ve en la computadora y en el Excel. */
const VENTA_EN_CELULAR = ['numero', 'fecha', 'estado', 'pendiente'];

/** La forma común, con las ventas recortadas en el celular y su propio estado vacío. */
export function vistaDeFaltaDeFactura(reporte: ReporteDeVentas): VistaDeReporte {
  const comun = vistaComun(reporte);
  return {
    ...comun,
    avisos: comun.avisos.filter((aviso) => aviso !== VACIO),
    secciones: comun.secciones.map((seccion) =>
      seccion.tabla.columnas.some(({ clave }) => clave === 'pendiente')
        ? { ...seccion, tabla: { ...seccion.tabla, enCelular: VENTA_EN_CELULAR } }
        : seccion,
    ),
    sinDatos: { titulo: VACIO, descripcion: 'Para revisar otro corte, cambie la fecha en «Ver cómo estaba al».' },
  };
}
