import { NOMBRES_DE_LIBROS } from '../textos';
import type { FoliosDelLibro, Libro, SolicitudDeLibro } from '../servicios/impresiones.api';
import type { Periodo } from '../servicios/periodos.api';

/** Lo que escribe el operador para imprimir un libro. */
export type FormularioDeImpresion = SolicitudDeLibro;

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
  'Período 13 (ajustes de cierre)',
];

export const nombreDeMes = (mes: number): string => MESES[mes - 1] ?? `Mes ${mes}`;

/** Los libros para un selector, ordenados por nombre. */
export function opcionesDeLibros(): { valor: Libro; texto: string }[] {
  return (Object.entries(NOMBRES_DE_LIBROS) as [Libro, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

/** El Libro de Inventarios se imprime siempre por ejercicio completo (meses 1 a 13). */
export const tieneRangoFijo = (libro: Libro): boolean => libro === 'inventarios';

/** Solo el Diario admite el modo resumido. */
export const admiteResumido = (libro: Libro): boolean => libro === 'diario';

export function formularioDeImpresionInicial(ejercicio: number): FormularioDeImpresion {
  return { libro: 'diario', ejercicio, desdeMes: 1, hastaMes: 12, modo: 'detallado' };
}

/** Deja el formulario coherente con las reglas del libro elegido (rango fijo, modo). */
export function ajustarAlLibro(formulario: FormularioDeImpresion): FormularioDeImpresion {
  const ajustado = { ...formulario };
  if (tieneRangoFijo(ajustado.libro)) {
    ajustado.desdeMes = 1;
    ajustado.hastaMes = 13;
  }
  // Los Estados Financieros de un año llegan hasta el cierre (período 13); quien quiera un mes lo cambia.
  if (ajustado.libro === 'estados_financieros' && ajustado.hastaMes === 12) ajustado.hastaMes = 13;
  if (!admiteResumido(ajustado.libro)) ajustado.modo = 'detallado';
  return ajustado;
}

/** Qué corregir en el rango de meses, o `null` si está bien. */
export function problemaDelRango(formulario: FormularioDeImpresion): string | null {
  if (formulario.desdeMes > formulario.hastaMes) return 'El mes inicial no puede ser posterior al mes final.';
  return null;
}

/** «Enero a marzo de 2026», «Abril de 2026». */
export function descripcionDelRango(formulario: FormularioDeImpresion): string {
  const desde = nombreDeMes(formulario.desdeMes);
  const meses = formulario.desdeMes === formulario.hastaMes ? desde : `${desde} a ${nombreDeMes(formulario.hastaMes)}`;
  return `${meses} de ${formulario.ejercicio}`;
}

/** Los ejercicios que existen, del más reciente al más antiguo; sin períodos, el actual y el anterior. */
export function ejerciciosDisponibles(periodos: readonly Periodo[], actual: number): number[] {
  const todos = new Set(periodos.map((periodo) => periodo.ejercicio));
  if (todos.size === 0) [actual, actual - 1].forEach((a) => todos.add(a));
  return [...todos].sort((a, b) => b - a);
}

/** El ejercicio con que abre la pantalla: el actual si existe, si no el más reciente. */
export function ejercicioInicial(ejercicios: readonly number[], actual: number): number {
  return ejercicios.includes(actual) ? actual : (ejercicios[0] ?? actual);
}

/** Conserva el ejercicio elegido mientras siga en la lista; si ya no está, vuelve al inicial. */
export function ejercicioVigente(ejercicios: readonly number[], elegido: number, actual: number): number {
  return ejercicios.includes(elegido) ? elegido : ejercicioInicial(ejercicios, actual);
}

const ESTADOS: Record<Periodo['estado'], string> = { abierto: 'abierto', cerrado: 'cerrado', definitivo: 'impreso' };

/** Los meses del selector; si se conoce el estado del período, lo dice (solo informa: el servidor decide). */
export function opcionesDeMeses(periodos: readonly Periodo[], ejercicio: number): { valor: number; texto: string }[] {
  return MESES.map((nombre, indice) => {
    const periodo = periodos.find((p) => p.ejercicio === ejercicio && p.mes === indice + 1);
    return { valor: indice + 1, texto: periodo ? `${nombre} — ${ESTADOS[periodo.estado]}` : nombre };
  });
}

/** Las impresiones, la más reciente primero. */
export function ordenarImpresiones<T extends { creadoEn: string }>(impresiones: readonly T[]): T[] {
  return [...impresiones].sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
}

/** «Folio 12», «Folios 12 a 15». */
export function textoDeFolios(desde: number, hasta: number): string {
  return desde === hasta ? `Folio ${desde}` : `Folios ${desde} a ${hasta}`;
}

/** Lo que se le muestra al operador antes de imprimir en definitivo, para que sepa qué va a pasar. */
export function resumenDeConfirmacion(formulario: FormularioDeImpresion, folios: FoliosDelLibro | undefined): string {
  const lineas = [
    `${NOMBRES_DE_LIBROS[formulario.libro]}: ${descripcionDelRango(formulario)}.`,
    folios ? `Empieza en el folio ${folios.siguienteFolio}.` : '',
    folios?.habilitacion
      ? `Hojas habilitadas: resolución ${folios.habilitacion.resolucion}, folios ${folios.habilitacion.folioDesde} a ${folios.habilitacion.folioHasta}.`
      : 'La habilitación de hojas no está registrada: no se revisa que los folios alcancen.',
    'Los meses cerrados del rango quedan definitivos y ya no se podrán reabrir.',
    'Si una hoja sale dañada, se anula la impresión y se imprime de nuevo con folios nuevos.',
  ];
  if (formulario.modo === 'resumido') lineas.splice(2, 0, 'Se imprime también el anexo con el detalle, sin folios.');
  return lineas.filter(Boolean).join('\n');
}

/** El formulario de la habilitación de un libro. Los números van como texto, como los entrega el campo. */
export interface FormularioDeHabilitacion {
  resolucion: string;
  folioDesde: string;
  folioHasta: string;
  ultimoFolio: string;
}

export function formularioDeHabilitacion(folios: FoliosDelLibro): FormularioDeHabilitacion {
  return {
    resolucion: folios.habilitacion?.resolucion ?? '',
    folioDesde: folios.habilitacion ? String(folios.habilitacion.folioDesde) : '',
    folioHasta: folios.habilitacion ? String(folios.habilitacion.folioHasta) : '',
    ultimoFolio: String(folios.ultimoFolio),
  };
}

/** Falta algún dato de la habilitación (no se juzga si el rango es válido: eso lo dice el servidor). */
export const habilitacionIncompleta = (f: FormularioDeHabilitacion): boolean =>
  !texto(f.resolucion) || !texto(f.folioDesde) || !texto(f.folioHasta);

/** Un campo `type=number` entrega número y no texto: se normaliza a texto recortado. */
const texto = (valor: unknown): string => String(valor ?? '').trim();

/** Lo que se manda al servidor; el último folio solo si el operador lo cambió. */
export function datosDeHabilitacion(f: FormularioDeHabilitacion, folios: FoliosDelLibro) {
  const datos: {
    habilitacion: { resolucion: string; folioDesde: number; folioHasta: number };
    ultimoFolio?: number;
  } = {
    habilitacion: {
      resolucion: texto(f.resolucion),
      folioDesde: Number(f.folioDesde),
      folioHasta: Number(f.folioHasta),
    },
  };
  const ultimo = texto(f.ultimoFolio);
  if (ultimo !== '' && Number(ultimo) !== folios.ultimoFolio) datos.ultimoFolio = Number(ultimo);
  return datos;
}
