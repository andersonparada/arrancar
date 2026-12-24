import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { ColumnaDeDinero, FilaDelLibro, LibroDelPeriodo, ResumenDelLibro } from '../../servicios/libro.api';
import { NOMBRE_CORTO_DE_DOCUMENTO } from '../../textos-de-documentos';
import { SIN_TIPO_DTE } from '../../textos-del-libro';
import { etiquetaDePeriodo, mesDe } from '../documentos/filtros-de-documentos';
import { CODIGOS_DTE_DE_LA_FAMILIA } from '../documentos/tipos-de-documento';
import type { TipoDeDocumento } from '../../servicios/documentos.api';

/** Un monto con signo del servidor es negativo si empieza con «-» y no es cero. */
export const esNegativo = (monto: string): boolean => monto.startsWith('-') && !/^-0(\.0+)?$/.test(monto);

/** «A-123» o «123» cuando no hay serie. */
export const numeroDeDocumento = (fila: { serie: string | null; numero: string }): string =>
  fila.serie ? `${fila.serie}-${fila.numero}` : fila.numero;

/** El nombre del código de la SAT («Factura»); si no se conoce, el código tal cual. */
export function nombreDelTipoDte(codigo: string | null): string {
  if (!codigo) return SIN_TIPO_DTE;
  const familias = Object.entries(CODIGOS_DTE_DE_LA_FAMILIA) as Array<[TipoDeDocumento, readonly string[]]>;
  const familia = familias.find(([, codigos]) => codigos.includes(codigo));
  return familia ? NOMBRE_CORTO_DE_DOCUMENTO[familia[0]] : codigo;
}

/** Una fila resta si es de nota de crédito: su total es negativo. El anexo y lo anulado no se pintan. */
export const filaResta = (fila: FilaDelLibro): boolean => !fila.esAnexo && !fila.anulado && esNegativo(fila.total);

/** El monto de una fila en una columna de dinero del servidor. */
export const montoDe = (fila: FilaDelLibro, campo: string): string => fila[campo as ColumnaDeDinero];

/** El total del período en una columna de dinero. */
export const totalDe = (resumen: ResumenDelLibro, campo: string): string => resumen.totales[campo as ColumnaDeDinero];

/** Las columnas de dinero (a la derecha y con total al pie) y cuántas son de texto (el pie las junta). */
export function repartoDeColumnas(libro: Pick<LibroDelPeriodo, 'columnas'>) {
  const dinero = libro.columnas.filter((c) => !c.esTexto);
  return { dinero, cantidadDeTexto: libro.columnas.length - dinero.length };
}

/**
 * La columna del total, la que no se esconde al deslizar: «total» en el libro general e «ingresos» en los demás. No es la
 * última, que es el anexo de notas de abono.
 */
export function campoDelTotal(columnas: LibroDelPeriodo['columnas']): string {
  return columnas.some(({ campo }) => campo === 'total') ? 'total' : 'ingresos';
}

/** El mes anterior al de `hoy`, como `AAAA-MM`: el libro que se está por declarar. */
export const periodoAnterior = (hoy: Date): string => mesDe(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1));

const MESES_QUE_SE_OFRECEN = 36;
const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Los últimos 36 meses (del actual hacia atrás); si `actual` es más antiguo, se agrega para que tenga etiqueta. */
export function opcionesDePeriodoDelLibro(hoy: Date, actual: string): OpcionBuscable<string>[] {
  const meses = Array.from({ length: MESES_QUE_SE_OFRECEN }, (_, atras) =>
    mesDe(new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1)),
  );
  const todos = meses.includes(actual) ? meses : [...meses, actual];
  return todos.map((mes) => ({ valor: mes, texto: conMayuscula(etiquetaDePeriodo(mes)) }));
}

/** Un monto de una tarjeta del resumen. */
export interface LineaDeResumen {
  clave: string;
  texto: string;
  monto: string;
  cantidad: number;
}

/** Los documentos por tipo de DTE, en orden de nombre. */
export function documentosPorTipo(resumen: ResumenDelLibro): LineaDeResumen[] {
  return resumen.porTipoDte
    .map((grupo) => ({
      clave: grupo.tipoDte ?? 'sin-tipo',
      texto: nombreDelTipoDte(grupo.tipoDte),
      monto: grupo.total,
      cantidad: grupo.cantidad,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));
}

/** El libro lleva IVA débito fiscal solo en el régimen general. */
export const llevaDebitoFiscal = (libro: Pick<LibroDelPeriodo, 'tipoDeLibro'>): boolean =>
  libro.tipoDeLibro === 'general';

/** Dice cuántos anulados salen en cero, o `null` si ninguno. */
export function textoDeAnulados(cantidad: number): string | null {
  if (cantidad === 0) return null;
  return cantidad === 1 ? '1 documento anulado' : `${cantidad} documentos anulados`;
}
