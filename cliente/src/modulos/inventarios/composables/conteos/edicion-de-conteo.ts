import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeCierre, DatosDeConteo, ResumenDeConteo } from '../../servicios/conteos.api';

/** Lo que se escribe al abrir un inventario físico. */
export interface EdicionDeConteo {
  abierta: boolean;
  bodegaId: string | null;
  categoriaId: string | null;
  /** Vacía es hoy. */
  fecha: string;
  participantes: string;
  observaciones: string;
}

export const conteoVacio = (): EdicionDeConteo => ({
  abierta: false,
  bodegaId: null,
  categoriaId: null,
  fecha: '',
  participantes: '',
  observaciones: '',
});

/** Sin bodega no se abre: el campo dice qué elegir. */
export function faltaLaBodega(edicion: EdicionDeConteo): Record<string, string> {
  return edicion.bodegaId ? {} : { bodegaId: 'Elija la bodega que va a contar.' };
}

export function aDatosDeConteo(edicion: EdicionDeConteo): DatosDeConteo {
  return {
    bodegaId: edicion.bodegaId ?? '',
    categoriaId: edicion.categoriaId,
    fecha: textoONulo(edicion.fecha),
    participantes: textoONulo(edicion.participantes),
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** Lo que se confirma al cerrar el conteo. */
export interface EdicionDeCierre {
  abierta: boolean;
  confirmarNoContados: boolean;
  participantes: string;
}

export const cierreVacio = (participantes: string | null = null): EdicionDeCierre => ({
  abierta: false,
  confirmarNoContados: false,
  participantes: participantes ?? '',
});

/** Con artículos sin contar, el cierre exige confirmar que valen cero: así no se cierra por descuido. */
export function faltaConfirmarPendientes(edicion: EdicionDeCierre, resumen: ResumenDeConteo): Record<string, string> {
  if (resumen.pendientes === 0 || edicion.confirmarNoContados) return {};
  return {
    confirmarNoContados:
      resumen.pendientes === 1
        ? 'Marque la casilla para confirmar que el artículo sin contar vale 0, o vuelva y cuéntelo.'
        : `Marque la casilla para confirmar que los ${resumen.pendientes} artículos sin contar valen 0, o vuelva y cuéntelos.`,
  };
}

export function aDatosDeCierre(edicion: EdicionDeCierre): DatosDeCierre {
  return { confirmarNoContados: edicion.confirmarNoContados, participantes: textoONulo(edicion.participantes) };
}
