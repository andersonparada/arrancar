import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { InstalacionParaElegir } from '../../servicios/catalogos.api';
import { OPCIONES_DE_TIPO } from './edicion-de-instalacion';
import { avisoDeCapacidad, textoDeOcupacion } from './ocupacion';

/** Lo que se sabe del lote que se edita para elegirle instalación. */
export interface LoteParaUbicar {
  localidadId: string | null;
  instalacionId: string | null;
  /** La que ya tiene guardada: puede estar inactiva y no venir entre las que se ofrecen. */
  instalacionGuardada: { id: string; nombre: string } | null;
  cabezas: number;
}

const deLaFinca = (instalaciones: InstalacionParaElegir[], localidadId: string | null) =>
  instalaciones.filter((instalacion) => instalacion.localidadId === localidadId);

/** «Galpón 1 · Galpón · 30 de 50 cabezas». */
const textoParaElegir = (instalacion: InstalacionParaElegir): string =>
  [instalacion.nombre, OPCIONES_DE_TIPO[instalacion.tipo], textoDeOcupacion(instalacion)].join(' · ');

/**
 * Las instalaciones activas de la finca del lote, más la que ya tiene. Vacío si la finca no lleva instalaciones: el
 * formulario no muestra el campo.
 */
export function opcionesDeInstalacion(
  instalaciones: InstalacionParaElegir[],
  { localidadId, instalacionGuardada }: LoteParaUbicar,
): OpcionDeRegistro[] {
  const opciones = deLaFinca(instalaciones, localidadId).map((instalacion) => ({
    valor: instalacion.id,
    texto: textoParaElegir(instalacion),
  }));
  if (instalacionGuardada && !opciones.some((opcion) => opcion.valor === instalacionGuardada.id))
    opciones.push({ valor: instalacionGuardada.id, texto: instalacionGuardada.nombre });
  return opciones.length ? [{ valor: null, texto: 'Sin instalación' }, ...opciones] : [];
}

/** Cuántas cabezas habría con este lote en la elegida, si ya no cabrían. */
export function avisoAlElegir(instalaciones: InstalacionParaElegir[], lote: LoteParaUbicar): string | null {
  const elegida = deLaFinca(instalaciones, lote.localidadId).find((i) => i.id === lote.instalacionId);
  if (!elegida) return null;
  const yaContadas = lote.instalacionGuardada?.id === elegida.id;
  const aviso = avisoDeCapacidad({
    capacidad: elegida.capacidad,
    cabezas: elegida.cabezas + (yaContadas ? 0 : lote.cabezas),
  });
  return aviso && `${aviso} Puede guardar de todos modos.`;
}
