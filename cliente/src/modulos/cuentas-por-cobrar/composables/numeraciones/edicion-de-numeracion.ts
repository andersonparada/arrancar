import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type {
  DatosCambioDeNumeracion,
  DatosNumeracionNueva,
  DatosReemplazo,
  DocumentoNumerado,
  Numeracion,
} from '../../servicios/numeraciones.api';

/** Qué documento numera cada numeración, con una palabra que el operador reconoce. */
export const OPCIONES_DE_DOCUMENTO: Record<DocumentoNumerado, string> = {
  venta: 'Comprobante de venta',
  recibo_de_pago: 'Recibo de pago (abonos a comprobantes de control)',
  recibo_de_cobro: 'Recibo de cobro (abonos a documentos fiscales)',
};

/** Lo que muestra cada campo de la ventana mientras se edita una numeración. */
export interface EdicionDeNumeracion {
  abierta: boolean;
  id: string | null;
  nombre: string;
  documento: DocumentoNumerado;
  formaId: string | null;
  cajaId: string | null;
  prefijo: string;
  activa: boolean;
  /** Al editar, así se imprimirá el próximo número (solo se ve, lo da el servidor). */
  vistaPrevia: string | null;
}

const NUMERACION_NUEVA = (): Omit<EdicionDeNumeracion, 'abierta' | 'id'> => ({
  nombre: '',
  documento: 'venta',
  formaId: null,
  cajaId: null,
  prefijo: '',
  activa: true,
  vistaPrevia: null,
});

/** La ventana abierta con los datos de la numeración, o vacía si es nueva. */
export function edicionDe(numeracion?: Numeracion): EdicionDeNumeracion {
  if (!numeracion) return { abierta: true, id: null, ...NUMERACION_NUEVA() };
  return {
    abierta: true,
    id: numeracion.id,
    nombre: textoDeEdicion(numeracion.nombre),
    documento: numeracion.documento,
    formaId: numeracion.formaId,
    cajaId: numeracion.cajaId,
    prefijo: textoDeEdicion(numeracion.prefijo),
    activa: numeracion.activa,
    vistaPrevia: numeracion.vistaPrevia,
  };
}

/** Solo una venta se ata a una forma: los recibos no. */
export const llevaForma = (documento: DocumentoNumerado): boolean => documento === 'venta';

/** Al crear: el documento manda sobre la forma (un recibo no lleva forma). */
export const datosDeNumeracionNueva = (edicion: EdicionDeNumeracion): DatosNumeracionNueva => ({
  nombre: edicion.nombre,
  documento: edicion.documento,
  formaId: llevaForma(edicion.documento) ? edicion.formaId : null,
  cajaId: edicion.cajaId,
  prefijo: edicion.prefijo,
});

/** Al cambiar: el documento y la forma no se cambian nunca. */
export const datosDeCambio = (edicion: EdicionDeNumeracion): DatosCambioDeNumeracion => ({
  nombre: edicion.nombre,
  prefijo: edicion.prefijo,
  cajaId: edicion.cajaId,
  activa: edicion.activa,
});

/** Lo mismo que hay hoy, pero con la numeración inactiva o activa, para el botón de inactivar y reactivar. */
export const datosAlternandoActiva = (numeracion: Numeracion): DatosCambioDeNumeracion => ({
  nombre: numeracion.nombre,
  prefijo: numeracion.prefijo,
  cajaId: numeracion.cajaId,
  activa: !numeracion.activa,
});

/** Lo que se escribe al reemplazar: otro nombre y otro prefijo; el resto se conserva. */
export interface EdicionDeReemplazo {
  abierta: boolean;
  numeracion: Numeracion | null;
  nombre: string;
  prefijo: string;
}

export const reemplazoVacio = (): EdicionDeReemplazo => ({ abierta: false, numeracion: null, nombre: '', prefijo: '' });

export const reemplazoDe = (numeracion: Numeracion): EdicionDeReemplazo => ({
  abierta: true,
  numeracion,
  nombre: numeracion.nombre,
  prefijo: '',
});

export const datosDeReemplazo = (edicion: EdicionDeReemplazo): DatosReemplazo => ({
  nombre: edicion.nombre,
  prefijo: edicion.prefijo,
});

/** El número con que sigue una numeración, escrito por quien la empieza a usar. */
export interface EdicionDeNumeroInicial {
  abierta: boolean;
  numeracion: Numeracion | null;
  numero: string;
}

export const numeroInicialVacio = (): EdicionDeNumeroInicial => ({ abierta: false, numeracion: null, numero: '' });

export const numeroInicialDe = (numeracion: Numeracion): EdicionDeNumeroInicial => ({
  abierta: true,
  numeracion,
  numero: textoDeEdicion(numeracion.proximoNumero),
});

/** El número escrito como entero; si no lo es, `Number.NaN` y el servidor avisa en el campo. */
export const numeroEscrito = (edicion: EdicionDeNumeroInicial): number => {
  const texto = edicion.numero.trim();
  return /^\d+$/.test(texto) ? Number(texto) : Number.NaN;
};
