import { numeroRequerido, textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { Controles } from '../../servicios/controles.api';

export const OPCIONES_SIN_EXISTENCIA = {
  bloquear: 'No dejar vender: avisar que no hay existencia',
  descarga_pendiente: 'Dejar vender y descargar después de Inventarios',
};

export const OPCIONES_DE_LOTE_VENCIDO = {
  bloquear: 'No dejar vender lotes vencidos',
  autorizar:
    'Dejar venderlos con la autorización de otra persona (alimento para animales, reproceso o reciclaje; nunca al público)',
};

export const OPCIONES_AL_EXCEDER_EL_LIMITE = {
  avisar: 'Solo avisar',
  pedir_permiso: 'Pedir autorización de un encargado',
  bloquear: 'No dejar vender',
};

export const OPCIONES_DE_ARQUEO_CIEGO = {
  segun_usuarios: 'Según el usuario (el cajero cuenta sin ver lo esperado)',
  siempre: 'Siempre: nadie ve lo esperado antes de contar',
  nunca: 'Nunca: se muestra lo esperado',
};

/** Lo que muestran los campos de la pantalla de controles: los números como texto, como los escribe el usuario. */
export interface EdicionDeControles {
  topeDeDescuentoSinPermiso: string;
  topeMaximoDeDescuento: string;
  /** Un campo `type="number"` entrega un número a Vue: puede ser texto o número. */
  topeDeGasto: string | number;
  minutosDeBloqueo: string;
  sinExistencia: Controles['sinExistencia'];
  loteVencido: Controles['loteVencido'];
  alExcederElLimiteDeCredito: Controles['alExcederElLimiteDeCredito'];
  arqueoCiego: Controles['arqueoCiego'];
  toleranciaDeCierre: string | number;
}

/** Los controles guardados, listos para los campos. */
export const edicionDe = (controles: Controles): EdicionDeControles => ({
  ...controles,
  topeDeDescuentoSinPermiso: textoDeEdicion(controles.topeDeDescuentoSinPermiso),
  topeMaximoDeDescuento: textoDeEdicion(controles.topeMaximoDeDescuento),
  topeDeGasto: textoDeEdicion(controles.topeDeGasto),
  minutosDeBloqueo: textoDeEdicion(controles.minutosDeBloqueo),
  toleranciaDeCierre: textoDeEdicion(controles.toleranciaDeCierre),
});

/** Lo que se manda al servidor: los números como números; si algo no es número, `NaN` y el servidor avisa en su campo. */
export const datosDeControles = (edicion: EdicionDeControles): Controles => ({
  ...edicion,
  topeDeDescuentoSinPermiso: numeroRequerido(edicion.topeDeDescuentoSinPermiso),
  topeMaximoDeDescuento: numeroRequerido(edicion.topeMaximoDeDescuento),
  minutosDeBloqueo: numeroRequerido(edicion.minutosDeBloqueo),
  topeDeGasto: textoDeEdicion(edicion.topeDeGasto).trim(),
  toleranciaDeCierre: textoDeEdicion(edicion.toleranciaDeCierre).trim(),
});

/** Lo que se manda al guardar: los controles y, si se escribió, el motivo del cambio. */
export const solicitudDeControles = (edicion: EdicionDeControles, motivo: string): Controles & { motivo?: string } => ({
  ...datosDeControles(edicion),
  ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
});
