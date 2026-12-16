import type { Descuento } from '../../servicios/descuentos.tipos';

export type AccionDeCierre = 'terminar' | 'anular';

/** La ventana de terminar o anular un descuento: pide el motivo y muestra qué va a pasar. */
export interface EdicionDeCierre {
  abierta: boolean;
  accion: AccionDeCierre;
  descuento: Descuento | null;
  /** Nombre de la persona, para decir a quién le pasa. */
  persona: string;
  motivo: string;
}

export const cierreCerrado = (): EdicionDeCierre => ({
  abierta: false,
  accion: 'terminar',
  descuento: null,
  persona: '',
  motivo: '',
});

export const cierreAbierto = (accion: AccionDeCierre, descuento: Descuento, persona: string): EdicionDeCierre => ({
  abierta: true,
  accion,
  descuento,
  persona,
  motivo: '',
});

export const LARGO_MINIMO_DEL_MOTIVO = 10;
export const LARGO_MAXIMO_DEL_MOTIVO = 300;

/** El motivo debe tener de 10 a 300 letras, igual que lo exige el servidor. */
export function errorDelMotivo(motivo: string): string | null {
  const largo = motivo.trim().length;
  if (largo < LARGO_MINIMO_DEL_MOTIVO) return `Explique el motivo con al menos ${LARGO_MINIMO_DEL_MOTIVO} letras.`;
  if (largo > LARGO_MAXIMO_DEL_MOTIVO) return `El motivo lleva hasta ${LARGO_MAXIMO_DEL_MOTIVO} letras.`;
  return null;
}

export const TEXTOS_DE_CIERRE: Record<AccionDeCierre, { titulo: string; boton: string; exito: string; ayuda: string }> =
  {
    terminar: {
      titulo: 'Terminar el descuento',
      boton: 'Terminar descuento',
      exito: 'Descuento terminado.',
      ayuda: 'Por ejemplo: el trabajador pagó el saldo por otro medio, o el juzgado levantó el embargo.',
    },
    anular: {
      titulo: 'Anular el descuento',
      boton: 'Anular descuento',
      exito: 'Descuento anulado.',
      ayuda: 'Por ejemplo: se registró por error o con datos equivocados.',
    },
  };
