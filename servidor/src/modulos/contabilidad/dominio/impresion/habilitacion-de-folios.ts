import { FoliosHabilitadosInsuficientes, HabilitacionInvalida } from './errores-de-impresion.js';

/** La habilitación de las hojas de un libro ante la SAT: su resolución y los folios habilitados (V-6). */
export interface Habilitacion {
  resolucion: string;
  folioDesde: number;
  folioHasta: number;
}

/** Los folios de un libro: el último usado y, si la empresa la registró, su habilitación vigente. */
export interface EstadoDeFolios {
  ultimoFolio: number;
  habilitacion: Habilitacion | null;
}

/** Cuando quedan menos folios que estos se avisa. */
export const FOLIOS_PARA_AVISAR = 20;

const MAXIMO_DE_LA_RESOLUCION = 60;
const MAXIMO_DE_FOLIO = 1_000_000;

const esFolio = (valor: number) => Number.isInteger(valor) && valor >= 1 && valor <= MAXIMO_DE_FOLIO;

/** @throws HabilitacionInvalida si la resolución no tiene entre 1 y 60 caracteres o el rango no es de folios enteros. */
export function habilitacionValida(datos: Habilitacion): Habilitacion {
  const resolucion = datos.resolucion.trim();
  if (resolucion.length < 1 || resolucion.length > MAXIMO_DE_LA_RESOLUCION)
    throw new HabilitacionInvalida(
      `La resolución de habilitación admite de 1 a ${MAXIMO_DE_LA_RESOLUCION} caracteres.`,
    );
  if (!esFolio(datos.folioDesde) || !esFolio(datos.folioHasta))
    throw new HabilitacionInvalida('Los folios habilitados son números enteros desde 1.');
  if (datos.folioDesde > datos.folioHasta)
    throw new HabilitacionInvalida('El primer folio habilitado no puede pasar del último.');
  return { resolucion, folioDesde: datos.folioDesde, folioHasta: datos.folioHasta };
}

/**
 * El último folio usado que acepta una habilitación: desde el anterior al primer folio habilitado hasta el último.
 * @throws HabilitacionInvalida si queda fuera.
 */
export function exigirUltimoFolioDentro(habilitacion: Habilitacion, ultimoFolio: number): void {
  if (
    !Number.isInteger(ultimoFolio) ||
    ultimoFolio < habilitacion.folioDesde - 1 ||
    ultimoFolio > habilitacion.folioHasta
  )
    throw new HabilitacionInvalida('El último folio usado debe estar dentro de los folios habilitados.');
}

/** Cuántos folios quedan en la habilitación; nulo si la empresa no la registró. */
export function foliosRestantes(estado: EstadoDeFolios): number | null {
  if (!estado.habilitacion) return null;
  return Math.max(0, estado.habilitacion.folioHasta - Math.max(estado.ultimoFolio, estado.habilitacion.folioDesde - 1));
}

/**
 * Rechaza la impresión que pasa del rango habilitado (P-7 = a): imprimir fuera de él es imprimir en hojas no
 * habilitadas. Sin habilitación registrada no se revisa.
 * @throws FoliosHabilitadosInsuficientes
 */
export function exigirFoliosSuficientes(estado: EstadoDeFolios, hojas: number): void {
  const restantes = foliosRestantes(estado);
  if (restantes !== null && hojas > restantes) throw new FoliosHabilitadosInsuficientes({ hojas, restantes });
}

/** Un aviso cuando después de imprimir quedan menos de 20 folios habilitados. */
export function avisoDeFolios(estado: EstadoDeFolios, hojasPorImprimir = 0): string | null {
  const restantes = foliosRestantes(estado);
  if (restantes === null) return null;
  const quedan = restantes - hojasPorImprimir;
  if (quedan >= FOLIOS_PARA_AVISAR) return null;
  return `Quedan ${quedan} folios habilitados: registre la nueva habilitación antes de que se acaben.`;
}
