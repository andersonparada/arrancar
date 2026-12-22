import type { FiltrosDeLineasDelLibro } from '../../servicios/compras.api';

const DIAS_DE_MARGEN = 30;

/** Suma o resta días a una fecha `AAAA-MM-DD`, sin depender de la zona horaria. */
export function moverFecha(fecha: string, dias: number): string {
  const f = new Date(`${fecha}T00:00:00Z`);
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

/** El rango inicial de la búsqueda: alrededor de la fecha de la compra, que el operador puede cambiar. */
export function rangoInicialDeLineas(fechaDeCompra: string | undefined): { desde: string; hasta: string } {
  if (!fechaDeCompra || Number.isNaN(Date.parse(fechaDeCompra))) return { desde: '', hasta: '' };
  return { desde: moverFecha(fechaDeCompra, -DIAS_DE_MARGEN), hasta: moverFecha(fechaDeCompra, DIAS_DE_MARGEN) };
}

/** Los filtros que se mandan al servidor: lo vacío no se manda. */
export function filtrosDeLineas(
  terceroId: string | null | undefined,
  rango: { desde: string; hasta: string; texto?: string },
): FiltrosDeLineasDelLibro {
  const filtros: FiltrosDeLineasDelLibro = {};
  if (terceroId) filtros.terceroId = terceroId;
  const texto = rango.texto?.trim();
  // Con el vendedor ya puesto, buscar otro nombre no tendría sentido.
  if (texto && !terceroId) filtros.texto = texto;
  if (rango.desde) filtros.desde = rango.desde;
  if (rango.hasta) filtros.hasta = rango.hasta;
  return filtros;
}
