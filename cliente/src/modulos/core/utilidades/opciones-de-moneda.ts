import type { Moneda } from '../servicios/monedas.api';
import { normalizarTexto, type OpcionBuscable } from './busqueda-de-opciones';

/** La moneda en que se llevan las cuentas de la empresa: siempre se ofrece, aunque el módulo esté apagado. */
export const MONEDA_BASE = 'GTQ';

/** Las monedas que se pueden elegir en una pantalla: las activas distintas del quetzal, ordenadas por nombre. */
export function monedasElegibles(catalogo: Moneda[]): Moneda[] {
  return catalogo
    .filter((moneda) => moneda.activa && moneda.codigo !== MONEDA_BASE)
    .sort((a, b) => normalizarTexto(a.nombre).localeCompare(normalizarTexto(b.nombre), 'es'));
}

/**
 * Las opciones del selector de moneda: el quetzal primero (aunque el catálogo no haya llegado) y luego las elegibles por nombre.
 * Con `incluirExtranjeras` en falso (módulo inactivo) solo queda el quetzal; `actual` se conserva aunque ya no se
 * ofrezca, para que un registro viejo no pierda su moneda al editarlo.
 */
export function opcionesDeMoneda(
  catalogo: Moneda[],
  incluirExtranjeras: boolean,
  actual?: string | null,
): OpcionBuscable<string>[] {
  const base = catalogo.find((moneda) => moneda.codigo === MONEDA_BASE);
  const quetzalDeRespaldo: OpcionBuscable<string>[] = base
    ? []
    : [{ valor: MONEDA_BASE, texto: `Quetzal (${MONEDA_BASE})` }];
  const elegibles = incluirExtranjeras ? monedasElegibles(catalogo) : [];
  const lista = [...(base ? [base] : []), ...elegibles];
  const conActual = [...lista];
  const falta = actual ? catalogo.find((m) => m.codigo === actual && !lista.includes(m)) : undefined;
  if (falta) conActual.push(falta);
  const opciones = conActual.map((moneda) => ({ valor: moneda.codigo, texto: `${moneda.nombre} (${moneda.codigo})` }));
  return [...quetzalDeRespaldo, ...opciones];
}

/** El símbolo de una moneda según el catálogo; si no está, su código. */
export const simboloDeMoneda = (catalogo: Moneda[], codigo: string): string =>
  catalogo.find((moneda) => moneda.codigo === codigo)?.simbolo ?? codigo;

/** Las monedas que el reporte de tipos puede consultar: las activas y las inactivas con serie del Banguat, sin el quetzal. */
export const monedasConSerie = (catalogo: Moneda[]): Moneda[] =>
  catalogo
    .filter((m) => m.codigo !== MONEDA_BASE && (m.activa || m.tieneSerieDelBanguat))
    .sort((a, b) => normalizarTexto(a.nombre).localeCompare(normalizarTexto(b.nombre), 'es'));
