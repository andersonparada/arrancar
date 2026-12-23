import { MontosSinPermiso } from '../dominio/errores-de-puesto.js';
import type { CuadrillaDto, SolicitudDeCuadrilla, VistaDeCuadrilla } from './dto/cuadrilla.dto.js';
import type { JornadaDeCuadrillaDto } from './dto/jornada-de-cuadrilla.dto.js';

/** Sin `planilla.montos.ver`, lo pactado con el contratista no sale. */
export function proyectarMontosDeCuadrilla(cuadrilla: CuadrillaDto, { verMontos }: VistaDeCuadrilla): CuadrillaDto {
  return verMontos ? cuadrilla : { ...cuadrilla, tarifaDiaria: null, tarifaPorUnidad: null };
}

export function proyectarMontosDeJornada(
  jornada: JornadaDeCuadrillaDto,
  { verMontos }: VistaDeCuadrilla,
): JornadaDeCuadrillaDto {
  return verMontos ? jornada : { ...jornada, tarifaDiaria: null, tarifaPorUnidad: null, montoEsperado: null };
}

/**
 * Quien no ve montos no escribe tarifas; al editar, las que había se conservan.
 * @throws MontosSinPermiso
 */
export function tarifasSegunElPermiso(
  solicitud: SolicitudDeCuadrilla,
  { verMontos }: VistaDeCuadrilla,
  previas: { tarifaDiaria: string | null; tarifaPorUnidad: string | null },
): SolicitudDeCuadrilla {
  if (verMontos) return solicitud;
  if ((solicitud.tarifaDiaria ?? null) !== null || (solicitud.tarifaPorUnidad ?? null) !== null) {
    throw new MontosSinPermiso('Para escribir las tarifas de un contratista necesita el permiso de ver montos.');
  }
  return { ...solicitud, tarifaDiaria: previas.tarifaDiaria, tarifaPorUnidad: previas.tarifaPorUnidad };
}

export const SIN_TARIFAS = { tarifaDiaria: null, tarifaPorUnidad: null };
