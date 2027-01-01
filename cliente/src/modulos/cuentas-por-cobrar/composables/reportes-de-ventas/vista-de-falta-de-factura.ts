import type { ReporteDeVentas } from '../../servicios/reportes-de-ventas.api';
import { sinFilas, type TablaDeCartera } from '../reportes-de-cartera/tabla-de-cartera';
import { vistaComun } from './vista-comun';
import type { VistaDeReporte } from './vista-de-reporte';

/** La nota con que el servidor avisa que no hay nada; aquí se dice como estado vacío. */
const VACIO = 'No hay ventas pendientes de factura a esa fecha.';

/** Venta, fecha, estado y monto pendiente: lo demás se ve en la computadora y en el Excel. */
const VENTA_EN_CELULAR = ['numero', 'fecha', 'estado', 'pendiente'];

/** El resumen por mes también tiene «pendiente»: solo se recorta lo que lista ventas. */
const esDeVentas = ({ columnas }: TablaDeCartera): boolean =>
  ['numero', 'pendiente'].every((buscada) => columnas.some(({ clave }) => clave === buscada));

/** La forma común, con las ventas recortadas en el celular y su propio estado vacío. */
export function vistaDeFaltaDeFactura(reporte: ReporteDeVentas): VistaDeReporte {
  const comun = vistaComun(reporte);
  // Con el resumen del mes a la vista no sale el estado vacío: entonces la nota se queda.
  const sinNada = comun.secciones.every(({ tabla }) => sinFilas(tabla));
  return {
    ...comun,
    avisos: comun.avisos.filter((aviso) => !sinNada || aviso !== VACIO),
    secciones: comun.secciones.map((seccion) =>
      esDeVentas(seccion.tabla) ? { ...seccion, tabla: { ...seccion.tabla, enCelular: VENTA_EN_CELULAR } } : seccion,
    ),
    sinDatos: { titulo: VACIO, descripcion: 'Para revisar otro corte, cambie la fecha en «Ver cómo estaba al».' },
  };
}
