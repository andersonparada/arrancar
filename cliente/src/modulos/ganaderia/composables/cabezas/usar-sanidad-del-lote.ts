import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAplicaciones, type Aplicacion } from '../../servicios/aplicaciones.api';
import type { Lote } from '../../servicios/lotes.api';
import { RETIRO_DE_LAS_CABEZAS_PASADAS } from '../sanidad/textos-de-anulacion';
import { usarCorreccionDeAplicacion } from '../sanidad/usar-correccion-de-aplicacion';

export interface SanidadDelLote {
  aplicaciones: Aplicacion[];
  /** Solo mientras el retiro sigue vigente, lo diga una aplicación del lote o las cabezas que llegaron. */
  retiroDeCarneHasta: string | null;
  retiroDeLecheHasta: string | null;
  retiroDeHuevosHasta?: string | null;
}

const SIN_SANIDAD: SanidadDelLote = { aplicaciones: [], retiroDeCarneHasta: null, retiroDeLecheHasta: null };

const CONSECUENCIA = `desaparece de la sanidad del lote y su retiro se recalcula. ${RETIRO_DE_LAS_CABEZAS_PASADAS}`;

async function leer({ id, localidadId }: Lote): Promise<SanidadDelLote> {
  const [aplicaciones, enRetiro] = await Promise.all([
    apiAplicaciones.listarDelLote(id),
    apiAplicaciones.enRetiro({ localidadId }),
  ]);
  const retiro = enRetiro.find((fila) => fila.loteId === id);
  return {
    aplicaciones,
    retiroDeCarneHasta: retiro?.retiroDeCarneHasta ?? null,
    retiroDeLecheHasta: retiro?.retiroDeLecheHasta ?? null,
    ...(retiro?.retiroDeHuevosHasta && { retiroDeHuevosHasta: retiro.retiroDeHuevosHasta }),
  };
}

/** El retiro vigente y las aplicaciones de un lote por cabezas, si el usuario puede ver la sanidad. */
export function usarSanidadDelLote(lote: () => Lote) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<SanidadDelLote>(
    () => (sesion.puede('ganaderia.sanidad.ver') ? leer(lote()) : Promise.resolve(SIN_SANIDAD)),
    SIN_SANIDAD,
    'No se pudo cargar la sanidad del lote.',
  );
  return { sanidad: datos, cargando, fallo, cargar, ...usarCorreccionDeAplicacion(cargar, CONSECUENCIA) };
}
