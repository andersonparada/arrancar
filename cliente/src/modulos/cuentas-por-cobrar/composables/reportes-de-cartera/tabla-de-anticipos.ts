import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AnticiposSinFactura } from '../../servicios/tipos-de-anticipos-sin-factura';
import {
  cifra,
  dinero,
  entero,
  fecha,
  filasDe,
  NOMBRES_DE_CLASE,
  texto,
  type TablaDeCartera,
} from './tabla-de-cartera';

const COLUMNAS_DE_ANTICIPOS = [
  texto('cliente', 'Cliente'),
  texto('recibo', 'Recibo'),
  texto('clase', 'Clase'),
  fecha('fechaDelCobro', 'Fecha del cobro'),
  texto('contrato', 'Contrato'),
  fecha('fechaPactada', 'Fecha pactada'),
  entero('diasPasados', 'Días pasados'),
  dinero('monto', 'Monto'),
  dinero('facturado', 'Facturado'),
  dinero('conControl', 'Solo con control'),
  dinero('devuelto', 'Devuelto'),
  dinero('sinFactura', 'Sin factura'),
  texto('reciboDeAnticipo', 'Recibo de anticipo (DTE)'),
];

const celdasDeAnticipo = ({ clienteNombre, clase, ...fila }: AnticiposSinFactura['filas'][number]) => ({
  ...fila,
  cliente: clienteNombre,
  clase: NOMBRES_DE_CLASE[clase],
});

function avisoDeLosQueFaltan({ porLlegar }: AnticiposSinFactura): string[] {
  if (!porLlegar?.anticipos) return [];
  const { anticipos, monto } = porLlegar;
  return [`Además hay ${anticipos} anticipos por ${cifra('', monto).valor} que aún no llegan a su fecha.`];
}

export function tablaDeAnticipos(reporte: AnticiposSinFactura): TablaDeCartera {
  const { titulo, hoy, filas, total, filtros, notas } = reporte;
  return {
    titulo,
    lineas: [`Al ${formatearFecha(hoy)}`, filtros],
    avisos: [...notas, ...avisoDeLosQueFaltan(reporte)],
    totales: [cifra('Sin factura', total, true)],
    columnas: COLUMNAS_DE_ANTICIPOS,
    secciones: [{ titulo: null, filas: filasDe(filas, celdasDeAnticipo) }],
    resumenes: [],
  };
}
