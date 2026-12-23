import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CuadrillaParaAnotar, DatosDeJornada, Jornada } from '../../servicios/jornadas.api';

/** El formulario de anotar una jornada. Los jornales siguen a las personas hasta que se cambien. */
export interface EdicionDeJornada {
  cuadrillaId: string | null;
  localidadId: string | null;
  fecha: string;
  personas: number;
  jornales: string;
  jornalesTocados: boolean;
  unidades: string;
  observaciones: string;
  motivo: string;
}

export const jornadaNueva = (hoy: string): EdicionDeJornada => ({
  cuadrillaId: null,
  localidadId: null,
  fecha: hoy,
  personas: 1,
  jornales: '1',
  jornalesTocados: false,
  unidades: '',
  observaciones: '',
  motivo: '',
});

/** Lo anotado, para corregirlo: se anula y se registra otra. */
export const edicionDeJornada = (jornada: Jornada): EdicionDeJornada => ({
  cuadrillaId: jornada.cuadrillaId,
  localidadId: jornada.localidadId,
  fecha: jornada.fecha,
  personas: jornada.personas,
  jornales: String(Number(jornada.jornales)),
  jornalesTocados: Number(jornada.jornales) !== jornada.personas,
  unidades: jornada.unidades === null ? '' : String(Number(jornada.unidades)),
  observaciones: textoDeEdicion(jornada.observaciones),
  motivo: '',
});

export const TOPE_DE_PERSONAS_DE_LA_EMPRESA = 200;
const TOPE_DE_UN_CONTRATISTA = 1000;

export const topeDePersonas = (contratista: boolean): number =>
  contratista ? TOPE_DE_UN_CONTRATISTA : TOPE_DE_PERSONAS_DE_LA_EMPRESA;

export function conPersonas(edicion: EdicionDeJornada, personas: number, tope: number): EdicionDeJornada {
  const acotadas = Math.min(tope, Math.max(1, Math.trunc(personas) || 1));
  const jornales = edicion.jornalesTocados ? edicion.jornales : String(acotadas);
  return { ...edicion, personas: acotadas, jornales };
}

export function datosDeJornada(edicion: EdicionDeJornada): DatosDeJornada {
  return {
    localidadId: edicion.localidadId ?? '',
    fecha: edicion.fecha,
    personas: edicion.personas,
    jornales: edicion.jornalesTocados ? textoONulo(edicion.jornales) : null,
    unidades: textoONulo(edicion.unidades),
    observaciones: textoONulo(edicion.observaciones),
  };
}

const DIAS_RECIENTES = 14;

/** Las cuadrillas para elegir: primero las usadas en las últimas dos semanas y después las demás, cada grupo por nombre. */
export function opcionesDeCuadrillaParaAnotar(cuadrillas: CuadrillaParaAnotar[], hoy: string) {
  const desde = new Date(Date.parse(hoy) - DIAS_RECIENTES * 86_400_000).toISOString().slice(0, 10);
  const reciente = (c: CuadrillaParaAnotar) => c.ultimaJornada !== null && c.ultimaJornada >= desde;
  return [...cuadrillas]
    .sort((a, b) => Number(reciente(b)) - Number(reciente(a)) || a.nombre.localeCompare(b.nombre, 'es'))
    .map((c) => ({ valor: c.id, texto: c.nombre, grupo: reciente(c) ? 'Usadas hace poco' : 'Otras cuadrillas' }));
}
