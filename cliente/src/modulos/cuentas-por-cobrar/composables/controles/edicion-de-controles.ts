import { numeroRequerido, textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { Controles, SolicitudDeControles } from '../../servicios/controles.api';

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
  topeDeCobroDirecto: string | number;
  minutosDeBloqueo: string;
  sinExistencia: Controles['sinExistencia'];
  loteVencido: Controles['loteVencido'];
  alExcederElLimiteDeCredito: Controles['alExcederElLimiteDeCredito'];
  arqueoCiego: Controles['arqueoCiego'];
  toleranciaDeCierre: string | number;
  montoDeDevolucionSinAutorizacion: string | number;
  /** Vacío: sin plazo. */
  diasParaAceptarDevoluciones: string | number;
}

/** Los controles guardados, listos para los campos. */
export const edicionDe = (controles: Controles): EdicionDeControles => ({
  ...controles,
  topeDeDescuentoSinPermiso: textoDeEdicion(controles.topeDeDescuentoSinPermiso),
  topeMaximoDeDescuento: textoDeEdicion(controles.topeMaximoDeDescuento),
  topeDeGasto: textoDeEdicion(controles.topeDeGasto),
  topeDeCobroDirecto: textoDeEdicion(controles.topeDeCobroDirecto),
  minutosDeBloqueo: textoDeEdicion(controles.minutosDeBloqueo),
  toleranciaDeCierre: textoDeEdicion(controles.toleranciaDeCierre),
  montoDeDevolucionSinAutorizacion: textoDeEdicion(controles.montoDeDevolucionSinAutorizacion),
  diasParaAceptarDevoluciones: textoDeEdicion(controles.diasParaAceptarDevoluciones),
});

/** Lo que se manda al servidor: los números como números; si algo no es número, `NaN` y el servidor avisa en su campo. */
export const datosDeControles = (edicion: EdicionDeControles): Controles => ({
  ...edicion,
  topeDeDescuentoSinPermiso: numeroRequerido(edicion.topeDeDescuentoSinPermiso),
  topeMaximoDeDescuento: numeroRequerido(edicion.topeMaximoDeDescuento),
  minutosDeBloqueo: numeroRequerido(edicion.minutosDeBloqueo),
  topeDeGasto: textoDeEdicion(edicion.topeDeGasto).trim(),
  topeDeCobroDirecto: textoDeEdicion(edicion.topeDeCobroDirecto).trim(),
  toleranciaDeCierre: textoDeEdicion(edicion.toleranciaDeCierre).trim(),
  montoDeDevolucionSinAutorizacion: textoDeEdicion(edicion.montoDeDevolucionSinAutorizacion).trim(),
  diasParaAceptarDevoluciones: textoDeEdicion(edicion.diasParaAceptarDevoluciones).trim()
    ? numeroRequerido(edicion.diasParaAceptarDevoluciones)
    : null,
});

/** Lo que el usuario escribe cuando el servidor pide a otra persona para subir un tope. */
export interface AutorizacionDeTope {
  usuario: string;
  contrasena: string;
  /** El servidor la pidió: se muestran los campos. */
  pedida: boolean;
}

export const autorizacionVacia = (): AutorizacionDeTope => ({ usuario: '', contrasena: '', pedida: false });

/** Los códigos con los que el servidor pide a la otra persona, o dice que la escrita no sirve. */
export const PIDE_SEGUNDA_PERSONA: readonly string[] = ['autorizacion_requerida', 'autorizacion_invalida'];

export interface TopeQueSube {
  etiqueta: string;
  antes: string;
  despues: string;
}

const TOPES = [
  ['topeDeCobroDirecto', 'Cobro sin caja ni banco sin otra persona'],
  ['topeDeGasto', 'Gasto que pide comprobante'],
  ['montoDeDevolucionSinAutorizacion', 'Devolución sin otra persona'],
] as const;

/** Los topes que están escritos más altos que lo guardado, para resumir qué se va a autorizar. */
export function topesQueSuben(guardado: EdicionDeControles, edicion: EdicionDeControles): TopeQueSube[] {
  return TOPES.filter(([campo]) => Number(edicion[campo]) > Number(guardado[campo])).map(([campo, etiqueta]) => ({
    etiqueta,
    antes: textoDeEdicion(guardado[campo]),
    despues: textoDeEdicion(edicion[campo]).trim(),
  }));
}

/** Lo que se manda al guardar: los controles, el motivo si se escribió y la segunda persona si se pidió. */
export function solicitudDeControles(
  edicion: EdicionDeControles,
  motivo: string,
  autorizacion: AutorizacionDeTope = autorizacionVacia(),
): SolicitudDeControles {
  const { pedida, usuario, contrasena } = autorizacion;
  const conPersona = pedida && usuario.trim() && contrasena;
  return {
    ...datosDeControles(edicion),
    ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
    ...(conPersona ? { segundaPersona: { usuario: usuario.trim(), contrasena } } : {}),
  };
}
