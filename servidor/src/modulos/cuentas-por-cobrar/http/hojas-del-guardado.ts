import type { ReporteDeDirectosConDineroDto } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import { columnas, dinero, fecha, siNo, texto } from './columnas-de-efectivo.js';
import { ANOTADOS_DESPUES, COMPROBANTES, DESTINOS, TIPOS_DE_AJUSTE } from './nombres-del-efectivo.js';

const COLUMNAS_DE_SALIDAS = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numero', 'Salida'], ['destino', 'Destino'], ['entregadoA', 'A quién se le dio'], ['concepto', 'Concepto']),
  ...texto(['tipoDeComprobante', 'Comprobante'], ['numeroDeComprobante', 'Número']),
  ...texto(['banco', 'Banco'], ['cuenta', 'Cuenta'], ['boleta', 'Boleta'], ['motivo', 'Motivo']),
  ...texto(['registradaPor', 'Registró']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDeAnulacion', 'Anulada']),
  ...texto(['motivoDeAnulacion', 'Motivo de la anulación']),
];

const COLUMNAS_POR_DESTINO = [
  ...texto(['destino', 'Destino']),
  ...columnas('entero', ['cantidad', 'Salidas']),
  ...dinero(['total', 'Total']),
];

const COLUMNAS_DE_CONTEOS = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['hora', 'Hora'], ['registradoPor', 'Registró'], ['contadoPor', 'Contó, si fue otra persona']),
  ...dinero(['contado', 'Contado'], ['esperado', 'Esperado'], ['diferencia', 'Diferencia']),
];

const COLUMNAS_DE_AJUSTES = [
  ...fecha(['fecha', 'Fecha del conteo']),
  ...texto(['tipo', 'Qué'], ['motivo', 'Motivo'], ['registradoPor', 'Ajustó']),
  ...siNo(['hechoPorUnaSolaPersona', 'Hecho por una sola persona']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDeAnulacion', 'Anulado']),
];

const COLUMNAS_DE_ANOTADO_DESPUES = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['tipo', 'Qué'], ['documento', 'Documento']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDelAjuste', 'Fecha del ajuste']),
  ...texto(['tipoDeAjuste', 'Ajuste']),
];

type Salida = ReporteDeDirectosConDineroDto['salidas'][number];

const filaDeSalida = ({ destino, tipoDeComprobante, ...salida }: Salida) => ({
  ...salida,
  destino: DESTINOS[destino],
  tipoDeComprobante: tipoDeComprobante && COMPROBANTES[tipoDeComprobante],
});

const hojasDeSalidas = ({ salidas, porComprobar, salidasPorDestino }: ReporteDeDirectosConDineroDto) => [
  { nombre: 'Salidas', columnas: COLUMNAS_DE_SALIDAS, filas: salidas.map(filaDeSalida) },
  { nombre: 'Por comprobar en el banco', columnas: COLUMNAS_DE_SALIDAS, filas: porComprobar.map(filaDeSalida) },
  {
    nombre: 'Salidas por destino',
    columnas: COLUMNAS_POR_DESTINO,
    filas: salidasPorDestino.map((fila) => ({ ...fila, destino: DESTINOS[fila.destino] })),
  },
];

/** Las salidas, los conteos, sus ajustes y lo anotado después de un ajuste. */
export function hojasDelGuardado(reporte: ReporteDeDirectosConDineroDto) {
  const { conteos, ajustes, anotadoDespuesDeUnAjuste } = reporte;
  return [
    ...hojasDeSalidas(reporte),
    { nombre: 'Conteos', columnas: COLUMNAS_DE_CONTEOS, filas: conteos.map((conteo) => ({ ...conteo })) },
    {
      nombre: 'Ajustes de conteos',
      columnas: COLUMNAS_DE_AJUSTES,
      filas: ajustes.map((ajuste) => ({ ...ajuste, tipo: TIPOS_DE_AJUSTE[ajuste.tipo] })),
    },
    {
      nombre: 'Anotado después de un ajuste',
      columnas: COLUMNAS_DE_ANOTADO_DESPUES,
      filas: anotadoDespuesDeUnAjuste.map((fila) => ({
        ...fila,
        tipo: ANOTADOS_DESPUES[fila.tipo],
        tipoDeAjuste: TIPOS_DE_AJUSTE[fila.tipoDeAjuste],
      })),
    },
  ];
}
