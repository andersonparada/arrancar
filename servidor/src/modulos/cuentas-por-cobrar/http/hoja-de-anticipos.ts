import type { AnticiposSinFacturaDto } from '../aplicacion/dto/reportes-de-cartera.dto.js';
import { columnasDelCliente, conClase, dinero, entero, fecha, notasDelReporte, texto } from './columnas-de-cartera.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

const COLUMNAS = [
  ...columnasDelCliente,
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

export function hojaDeAnticipos(reporte: AnticiposSinFacturaDto): HojaDeReporte {
  const { titulo, hoy, filas, total, porLlegar } = reporte;
  return {
    columnas: COLUMNAS,
    filas: filas.map(conClase),
    notas: [
      ...notasDelReporte(`${titulo}. Al ${hoy}.`, reporte, null),
      `Total sin factura: Q ${total}.`,
      ...(porLlegar && porLlegar.anticipos > 0
        ? [`Además hay ${porLlegar.anticipos} anticipos por Q ${porLlegar.monto} que aún no llegan a su fecha.`]
        : []),
    ],
  };
}
