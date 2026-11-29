import type { ColumnaDeDinero, FilaDelLibro } from './fila-del-libro.js';
import type { TipoDeLibro } from './tipo-de-libro.js';

export type CampoDeTexto = 'numeroDeFila' | 'fecha' | 'tipoDte' | 'serie' | 'numero' | 'nit' | 'nombre';
export type CampoDelLibro = CampoDeTexto | ColumnaDeDinero;

/** Una columna del libro impreso o exportado: su título y de qué campo de la fila sale. */
export interface ColumnaDelLibro {
  titulo: string;
  campo: CampoDelLibro;
}

const TEXTOS: ColumnaDelLibro[] = [
  { titulo: 'Nº', campo: 'numeroDeFila' },
  { titulo: 'Fecha', campo: 'fecha' },
  { titulo: 'Tipo', campo: 'tipoDte' },
  { titulo: 'Serie', campo: 'serie' },
  { titulo: 'Número', campo: 'numero' },
  { titulo: 'NIT', campo: 'nit' },
  { titulo: 'Cliente', campo: 'nombre' },
];

const FACTURA_ESPECIAL: ColumnaDelLibro = {
  titulo: 'Ventas con factura especial (IVA retenido en su totalidad)',
  campo: 'facturaEspecial',
};
const NOTAS_DE_ABONO: ColumnaDelLibro = {
  titulo: 'Anexo: notas de abono (fuera de los totales)',
  campo: 'notasDeAbono',
};

/** Las columnas de cada libro (§3.4); la factura especial y el anexo de abonos quedan fuera del débito y del total. */
export const COLUMNAS_DEL_LIBRO: Readonly<Record<TipoDeLibro, readonly ColumnaDelLibro[]>> = {
  general: [
    ...TEXTOS,
    { titulo: 'Gravadas: bienes', campo: 'bienes' },
    { titulo: 'Gravadas: servicios', campo: 'servicios' },
    { titulo: 'Exentas y no afectas', campo: 'exentoYNoAfecto' },
    { titulo: 'Exportación', campo: 'exportacion' },
    { titulo: 'IVA débito fiscal', campo: 'ivaDebito' },
    { titulo: 'Total', campo: 'total' },
    FACTURA_ESPECIAL,
    NOTAS_DE_ABONO,
  ],
  de_ingresos: [...TEXTOS, { titulo: 'Ingresos del mes', campo: 'ingresos' }, FACTURA_ESPECIAL, NOTAS_DE_ABONO],
  primario_pecuario: [
    ...TEXTOS,
    { titulo: 'Ventas locales', campo: 'ventasLocales' },
    { titulo: 'Exportaciones', campo: 'exportacion' },
    { titulo: 'Total', campo: 'ingresos' },
    FACTURA_ESPECIAL,
    NOTAS_DE_ABONO,
  ],
};

const CAMPOS_DE_TEXTO: ReadonlySet<CampoDelLibro> = new Set<CampoDelLibro>([
  'numeroDeFila',
  'fecha',
  'tipoDte',
  'serie',
  'numero',
  'nit',
  'nombre',
]);

export const esCampoDeTexto = (campo: CampoDelLibro): campo is CampoDeTexto => CAMPOS_DE_TEXTO.has(campo);

/** El valor de una fila en un campo de texto, sin nulos. */
export const textoDelCampo = (fila: FilaDelLibro, campo: CampoDeTexto): string => String(fila[campo] ?? '');
