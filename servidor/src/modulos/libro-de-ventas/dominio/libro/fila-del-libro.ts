import { TEXTO_DE_CAUSA_DE_ANULACION } from '../baja-de-documento.js';
import type { TipoDte } from '../tipos-de-documento.js';
import type { DocumentoDelLibro, FacturaQueCorrigeLaNota } from './documento-del-libro.js';

/**
 * Las columnas de dinero de una fila, en centavos y con signo. `ingresos` (todo lo vendido sin IVA) y `ventasLocales`
 * (lo que no es exportación) alimentan al libro de ingresos, al de primario y pecuario y a las cifras de la declaración.
 * `facturaEspecial` y `notasDeAbono` quedan fuera del total y del débito.
 */
export interface MontosDelLibro {
  bienes: number;
  servicios: number;
  exentoYNoAfecto: number;
  exportacion: number;
  ivaDebito: number;
  ventasLocales: number;
  ingresos: number;
  /** Ventas con factura especial: el comprador retiene todo el IVA, así que no hay débito (§4.5, V-1). */
  facturaEspecial: number;
  /** Anexo de notas de abono: no suma a ningún total (V-5). */
  notasDeAbono: number;
  total: number;
}

export type ColumnaDeDinero = keyof MontosDelLibro;

export const COLUMNAS_DE_DINERO: readonly ColumnaDeDinero[] = [
  'bienes',
  'servicios',
  'exentoYNoAfecto',
  'exportacion',
  'ivaDebito',
  'ventasLocales',
  'ingresos',
  'facturaEspecial',
  'notasDeAbono',
  'total',
];

export interface FilaDelLibro extends MontosDelLibro {
  documentoId: string;
  /** Correlativo de la fila en el período, desde 1 (el anexo sigue a las demás). */
  numeroDeFila: number;
  fecha: string;
  tipoDte: TipoDte | null;
  serie: string | null;
  numero: string;
  nit: string | null;
  nombre: string;
  anulado: boolean;
  /** Va en el anexo de notas de abono. */
  esAnexo: boolean;
  /** Cuenta como operación de la declaración: factura o nota vigente (no abono, factura especial ni recibo). */
  esOperacion: boolean;
  /** Solo en una nota: «SERIE-NÚMERO del dd/mm/aaaa» (solo lo usa el Excel). */
  documentoQueModifica: string | null;
}

const montosEnCero = (): MontosDelLibro =>
  Object.fromEntries(COLUMNAS_DE_DINERO.map((columna) => [columna, 0])) as unknown as MontosDelLibro;

function montosDeVenta(d: DocumentoDelLibro): MontosDelLibro {
  // Los otros impuestos que se cobran de paso (INGUAT, timbre, IDP) no son ingreso: solo van en el total.
  const exentoYNoAfecto = d.exento;
  const ingresos = d.gravadoBienes + d.gravadoServicios + exentoYNoAfecto + d.exportacion;
  return {
    ...montosEnCero(),
    bienes: d.gravadoBienes,
    servicios: d.gravadoServicios,
    exentoYNoAfecto,
    exportacion: d.exportacion,
    ivaDebito: d.iva,
    ventasLocales: ingresos - d.exportacion,
    ingresos,
    total: d.total,
  };
}

const aTexto = (factura: FacturaQueCorrigeLaNota | null): string | null => {
  if (!factura) return null;
  const [anio, mes, dia] = factura.fecha.split('-');
  const numero = factura.serie ? `${factura.serie}-${factura.numero}` : factura.numero;
  return `${numero} del ${dia}/${mes}/${anio}`;
};

/** La nota de crédito resta; la de débito y todo lo demás suma. */
const signoDe = (d: DocumentoDelLibro): 1 | -1 => (d.tipo === 'nota_de_credito' ? -1 : 1);

/** Los montos de un documento vigente: la factura especial y la nota de abono van a su columna y no al total. */
export function montosDelDocumento(d: DocumentoDelLibro): MontosDelLibro {
  if (d.estado === 'anulado') return montosEnCero();
  if (d.tipo === 'nota_de_abono') return { ...montosEnCero(), notasDeAbono: d.total };
  const ventas = montosDeVenta(d);
  if (d.tipo === 'factura_especial_recibida') return { ...montosEnCero(), facturaEspecial: ventas.ingresos };
  const signo = signoDe(d);
  const conSigno = { ...ventas };
  for (const columna of COLUMNAS_DE_DINERO) conSigno[columna] = signo * ventas[columna] || 0;
  return conSigno;
}

const NO_CUENTAN_COMO_OPERACION = ['nota_de_abono', 'factura_especial_recibida', 'recibo'];

/** Repartir un documento en las columnas del libro y ponerle el signo. Función pura. */
export function filaDelLibro(documento: DocumentoDelLibro, numeroDeFila: number): FilaDelLibro {
  const anulado = documento.estado === 'anulado';
  return {
    documentoId: documento.id,
    numeroDeFila,
    fecha: documento.fechaEmision,
    tipoDte: documento.tipoDte,
    serie: documento.serie,
    numero: documento.numero,
    nit: anulado ? null : documento.nitDelReceptor,
    nombre: anulado
      ? TEXTO_DE_CAUSA_DE_ANULACION[documento.causaDeAnulacion ?? 'fel_anulada_en_la_sat']
      : documento.nombreDelReceptor,
    anulado,
    esAnexo: documento.tipo === 'nota_de_abono',
    esOperacion: !anulado && !NO_CUENTAN_COMO_OPERACION.includes(documento.tipo),
    documentoQueModifica: aTexto(documento.documentoQueModifica),
    ...montosDelDocumento(documento),
  };
}
