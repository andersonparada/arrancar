import type { ComprasYVentas, FilaDeGuia, GuiasDeMovilizacion } from '../../servicios/reportes.api';
import type { Compra } from '../../servicios/compras.api';
import type { Venta } from '../../servicios/ventas.api';
import { pesoDelReporte, type UnidadesDeReporte } from './unidades-de-reporte';
import { numeroDeSalida } from '../salidas/textos-de-salidas';
import {
  avisosDeAlcance,
  col,
  conFilas,
  enteroTexto,
  fila,
  type ColumnaDeVista,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const ORIGENES: Record<FilaDeGuia['origen'], string> = {
  compra: 'Compra',
  venta: 'Venta',
  traslado: 'Traslado entre fincas',
};

const COLUMNAS_DE_GUIAS = [
  ...[col('origen', 'Origen'), col('numero', 'Número'), col('fecha', 'Fecha', 'fecha')],
  ...[col('cabezas', 'Cabezas', 'entero'), col('guia', 'Guía'), col('fechaGuia', 'Fecha de la guía', 'fecha')],
  col('conGuia', 'Con guía', 'siNo'),
];

const filaDeGuia = (f: FilaDeGuia): FilaDeVista =>
  fila(
    {
      ...{ origen: ORIGENES[f.origen], numero: f.numero, fecha: f.fecha, cabezas: f.cabezas },
      ...{ guia: f.guiaDeMovilizacion, fechaGuia: f.fechaDeLaGuia, conGuia: f.tieneGuia },
    },
    f.tieneGuia ? undefined : 'alerta',
  );

/** «Guías de movilización» (§13): compras, ventas y traslados entre fincas, con y sin guía. */
export function vistaDeGuias(datos: GuiasDeMovilizacion): VistaDeReporte {
  const seccion = {
    titulo: null,
    columnas: COLUMNAS_DE_GUIAS,
    filas: datos.filas.map(filaDeGuia),
    vacio: 'No hubo compras, ventas ni traslados en este período.',
  };
  return {
    avisos: avisosDeAlcance(datos.soloFincasAsignadas),
    cifras: [{ etiqueta: 'Sin guía', valor: enteroTexto(datos.sinGuia), destacada: datos.sinGuia > 0 }],
    secciones: conFilas([seccion]),
  };
}

type Precios = { precioTotal?: string | null; moneda?: string | null };

/** Sin `compras.ver` o `ventas.ver` el servidor no manda los precios: sus columnas no se muestran. */
const conPrecios = (registros: Precios[]): boolean => registros.some((r) => r.precioTotal !== undefined);

const columnasDeSalida = (tercero: string, precios: boolean, peso: string): ColumnaDeVista[] => [
  ...[col('numero', 'Número'), col('fecha', 'Fecha', 'fecha'), col('tercero', tercero)],
  ...[col('cabezas', 'Cabezas', 'entero'), col('peso', `Peso total (${peso})`, 'decimal')],
  ...(precios ? [col('precio', 'Precio total', 'decimal'), col('moneda', 'Moneda')] : []),
  ...[col('documento', 'Documento fiscal'), col('guia', 'Guía')],
];

const celdasComunes = (r: Compra | Venta, u: UnidadesDeReporte): FilaDeVista['celdas'] => ({
  numero: numeroDeSalida(r.numero, r.anioDeNumero),
  fecha: r.fecha,
  cabezas: r.cabezas,
  peso: pesoDelReporte(r.pesoTotalKg, u),
  precio: r.precioTotal ? Number(r.precioTotal) : null,
  moneda: r.moneda ?? null,
  guia: r.guiaDeMovilizacion,
});

const documentoDeCompra = (c: Compra): string =>
  c.lineasDelLibro > 0 ? `Sí (${c.lineasDelLibro} en el libro)` : 'Sin documento';

const documentoDeVenta = (v: Venta): string => {
  if (v.documentoDeVentaId === null) return 'Sin documento';
  return v.documentoAnulado ? 'Documento anulado' : 'Sí';
};

const filaDeSalida = (celdas: FilaDeVista['celdas'], documento: string): FilaDeVista =>
  fila({ ...celdas, documento }, documento.startsWith('Sí') ? undefined : 'alerta');

/** «Compras y ventas de ganado» (§13): con y sin documento fiscal ligado; el servidor quita los precios sin permiso. */
export function vistaDeComprasYVentas(datos: ComprasYVentas, unidades: UnidadesDeReporte): VistaDeReporte {
  return {
    avisos: avisosDeAlcance(datos.soloFincasAsignadas),
    cifras: [
      { etiqueta: 'Compras sin documento fiscal', valor: enteroTexto(datos.comprasSinDocumentoFiscal) },
      { etiqueta: 'Ventas sin documento fiscal', valor: enteroTexto(datos.ventasSinDocumentoFiscal) },
    ],
    secciones: conFilas([
      {
        titulo: 'Compras',
        columnas: columnasDeSalida('Proveedor', conPrecios(datos.compras), unidades.peso),
        filas: datos.compras.map((c) =>
          filaDeSalida({ ...celdasComunes(c, unidades), tercero: c.proveedor }, documentoDeCompra(c)),
        ),
      },
      {
        titulo: 'Ventas',
        columnas: columnasDeSalida('Cliente', conPrecios(datos.ventas), unidades.peso),
        filas: datos.ventas.map((v) =>
          filaDeSalida({ ...celdasComunes(v, unidades), tercero: v.cliente }, documentoDeVenta(v)),
        ),
      },
    ]),
  };
}
