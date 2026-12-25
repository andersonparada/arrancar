import { formatearFecha, formatearFechaHora } from '@/modulos/core/utilidades/formato';
import type { AccionDelHistorial, CargaInicial, EntradaDelHistorial } from '../servicios/cierre-de-carga.tipos';

const diferencias = (n: number) => (n === 1 ? '1 diferencia' : `${n} diferencias`);

/** El motivo lo escribe la persona, con o sin punto; después puede seguir otra frase. */
const conPunto = (texto: string): string => (/[.!?…]$/.test(texto.trim()) ? texto.trim() : `${texto.trim()}.`);

/**
 * La línea de la sección tras cerrar: «Cerrada el dd/mm/aaaa por X, con N diferencias: motivo».
 * `null` mientras la carga está abierta.
 */
export function textoDelUltimoCierre(carga: CargaInicial): string | null {
  if (!carga.cerrada || !carga.cerradaEn) return null;
  const inicio = `Cerrada el ${formatearFecha(carga.cerradaEn)}${carga.cerradaPor ? ` por ${carga.cerradaPor}` : ''}`;
  const cierre = carga.ultimoCierre;
  if (!cierre?.revisionGuardada) return `${inicio} (antes de que se guardara la revisión).`;
  const cuantas = cierre.diferencias === 0 ? 'sin diferencias' : `con ${diferencias(cierre.diferencias)}`;
  return `${inicio}, ${cuantas}${cierre.motivo ? `: ${conPunto(cierre.motivo)}` : '.'}`;
}

/** Los avisos que dejó el último cierre, como «y 2 avisos»; vacío si no hubo o no hay revisión guardada. */
export function textoDeAvisosDelCierre(carga: CargaInicial): string {
  const avisos = carga.ultimoCierre?.avisos ?? 0;
  if (!carga.ultimoCierre?.revisionGuardada || avisos === 0) return '';
  return avisos === 1 ? 'Además quedó 1 aviso.' : `Además quedaron ${avisos} avisos.`;
}

const TITULO_DE_ACCION: Record<AccionDelHistorial, string> = {
  cerrar: 'Cierre',
  reabrir: 'Reapertura',
  corregir: 'Cambio de la fecha de inicio',
  quitar: 'Balance de apertura quitado',
  adjuntar: 'Balance de apertura adjuntado',
};

/** Una entrada del historial lista para mostrar: título, quién y cuándo, detalle y si se puede abrir su revisión. */
export interface LineaDelHistorial {
  id: string;
  titulo: string;
  cuando: string;
  detalle: string | null;
  motivo: string | null;
  conRevision: boolean;
}

function detalleDelCierre({ diferencias: d, avisos: a }: EntradaDelHistorial): string {
  const partes = [d === 0 || d === null ? 'sin diferencias' : diferencias(d)];
  if (a) partes.push(a === 1 ? '1 aviso' : `${a} avisos`);
  return partes.join(', ');
}

function detalleDe(entrada: EntradaDelHistorial): string | null {
  if (entrada.accion === 'cerrar') return detalleDelCierre(entrada);
  if (!entrada.fechaAnterior) return null;
  const antes = `La fecha anterior era el ${formatearFecha(entrada.fechaAnterior)}`;
  return entrada.fechaNueva ? `${antes}; quedó el ${formatearFecha(entrada.fechaNueva)}.` : `${antes}.`;
}

export function lineaDelHistorial(entrada: EntradaDelHistorial): LineaDelHistorial {
  return {
    id: entrada.id,
    titulo: TITULO_DE_ACCION[entrada.accion],
    cuando: `${formatearFechaHora(entrada.fecha)}${entrada.porNombre ? ` · ${entrada.porNombre}` : ''}`,
    detalle: detalleDe(entrada),
    motivo: entrada.motivo,
    conRevision: entrada.accion === 'cerrar',
  };
}

/** El cierre más reciente del historial (viene de la más nueva a la más vieja). */
export const ultimoCierreDelHistorial = (entradas: EntradaDelHistorial[]): EntradaDelHistorial | null =>
  entradas.find((entrada) => entrada.accion === 'cerrar') ?? null;
