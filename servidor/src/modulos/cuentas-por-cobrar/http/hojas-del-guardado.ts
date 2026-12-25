import type { ReporteDeDirectosConDineroDto } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import { columnas, dinero, fecha, siNo, texto } from './columnas-de-efectivo.js';
import { ANOTADOS_DESPUES, COMPROBANTES, DESTINOS, TIPOS_DE_AJUSTE } from './nombres-del-efectivo.js';

const COLUMNAS_DE_SALIDAS = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['estado', 'Estado']),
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
  ...texto(['anuladoPor', 'Anuló'], ['motivoDeAnulacion', 'Motivo de la anulación']),
];

const COLUMNAS_DE_ANOTADO_DESPUES = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['tipo', 'Qué'], ['documento', 'Documento']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDelAjuste', 'Fecha del ajuste']),
  ...texto(['tipoDeAjuste', 'Ajuste']),
];

type Salida = ReporteDeDirectosConDineroDto['salidas'][number];
type Periodo = Pick<ReporteDeDirectosConDineroDto, 'desde' | 'hasta'>;

/** «Vigente» es la que cuenta en «Salidas por destino»: del período y sin anular a su fecha final. */
function estadoDeSalida({ fecha, fechaDeAnulacion }: Salida, { desde, hasta }: Periodo): string {
  if (fecha < desde) return 'Anulada, de antes del período';
  return fechaDeAnulacion === null || fechaDeAnulacion > hasta ? 'Vigente' : 'Anulada';
}

const filaDeSalida = (periodo: Periodo) => (salida: Salida) => ({
  ...salida,
  estado: estadoDeSalida(salida, periodo),
  destino: DESTINOS[salida.destino],
  tipoDeComprobante: salida.tipoDeComprobante && COMPROBANTES[salida.tipoDeComprobante],
});

/** Por qué los totales de salidas no son la suma de las hojas, para «Notas»; sin salidas, nada. */
export function notasDeSalidas({ salidas, porComprobar }: ReporteDeDirectosConDineroDto): string[] {
  if (salidas.length + porComprobar.length === 0) return [];
  return [
    '«Salidas por destino» suma las salidas del período que seguían vigentes a su fecha final, también las del banco.',
    'No resta las salidas de meses anteriores anuladas en este período; esas salen en las hojas de salidas con su fecha de anulación.',
    'En las hojas de salidas, para sumar la columna Monto deje solo las de Estado «Vigente».',
  ];
}

const hojasDeSalidas = (reporte: ReporteDeDirectosConDineroDto) => {
  const fila = filaDeSalida(reporte);
  return [
    { nombre: 'Salidas', columnas: COLUMNAS_DE_SALIDAS, filas: reporte.salidas.map(fila) },
    { nombre: 'Por comprobar en el banco', columnas: COLUMNAS_DE_SALIDAS, filas: reporte.porComprobar.map(fila) },
    {
      nombre: 'Salidas por destino',
      columnas: COLUMNAS_POR_DESTINO,
      filas: reporte.salidasPorDestino.map((total) => ({ ...total, destino: DESTINOS[total.destino] })),
    },
  ];
};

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
