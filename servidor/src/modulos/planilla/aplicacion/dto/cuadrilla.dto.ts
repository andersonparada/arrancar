import type { DatosDeCuadrilla, EstadoDeCuadrilla } from '../../dominio/cuadrillas/datos-de-cuadrilla.js';

export interface CuadrillaDto extends DatosDeCuadrilla {
  id: string;
  estado: EstadoDeCuadrilla;
  localidadNombre: string | null;
  grupoDePagoNombre: string | null;
  puestoNombre: string | null;
  encargadoNombre: string | null;
  contratistaNombre: string | null;
  /** Códigos calculados: `posible_intermediario`, `cuadrilla_sin_plazo`, `cuadrilla_sin_encargado`. */
  avisos: string[];
  /** Qué completar para poder dar de alta a alguien al repartir (`cuadrilla_sin_plazo`). */
  faltaParaElPlazo: Array<'vigenteHasta' | 'descripcionDelHecho'>;
  /** Los motivos de `posible_intermediario`, ya escritos. */
  motivosDeIntermediario: string[];
  jornadasSinRepartir: number;
  ultimaJornada: string | null;
}

/** Lo que llega al crear o cambiar una cuadrilla; `tarifaDesde` solo al cambiar una tarifa con jornadas (§39.10). */
export type SolicitudDeCuadrilla = DatosDeCuadrilla & { tarifaDesde?: string | null };

export interface RespuestaDeEdicionDeCuadrilla {
  cuadrilla: CuadrillaDto;
  /** Jornadas que recibieron la tarifa nueva (solo las que el usuario ve). */
  jornadasConTarifaNueva: number;
}

export interface FiltroDeCuadrillas {
  estado?: EstadoDeCuadrilla;
  clase?: DatosDeCuadrilla['clase'];
  localidadId?: string;
  grupoDePagoId?: string;
  texto?: string;
}

/** Quién mira: si puede ver y escribir los montos (`planilla.montos.ver`). */
export interface VistaDeCuadrilla {
  verMontos: boolean;
}
