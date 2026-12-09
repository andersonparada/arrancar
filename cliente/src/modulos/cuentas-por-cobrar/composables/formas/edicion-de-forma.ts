import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type {
  DatosForma,
  DatosFormaNueva,
  FormaDeVenta,
  FormaEnCaja,
  NumeracionDeForma,
  PlantillaDeComprobante,
  TituloDeComprobante,
} from '../../servicios/formas.api';

/** Los únicos títulos que puede llevar el comprobante de una forma de control: no hay texto libre. */
export const OPCIONES_DE_TITULO: Record<TituloDeComprobante, string> = {
  'Comprobante de venta': 'Comprobante de venta',
  'Nota de venta': 'Nota de venta',
  Ticket: 'Ticket',
  'Comprobante de pedido': 'Comprobante de pedido',
};

export const OPCIONES_DE_PLANTILLA: Record<PlantillaDeComprobante, string> = {
  ticket_58: 'Ticket de 58 mm',
  ticket_80: 'Ticket de 80 mm',
  media_carta: 'Media carta',
};

/** Lo que muestra cada campo de la ventana mientras se edita una forma de venta. */
export interface EdicionDeForma {
  abierta: boolean;
  id: string | null;
  nombre: string;
  activa: boolean;
  tituloDelComprobante: TituloDeComprobante;
  plantilla: PlantillaDeComprobante;
  admiteCredito: boolean;
  aplicaATodasLasCajas: boolean;
  aplicaATodosLosUsuarios: boolean;
  /** Las cajas donde se ofrece, cuando no es para todas. */
  cajasElegidas: string[];
  /** Las cajas donde es la forma que se propone primero. */
  cajasPredeterminadas: string[];
  usuarios: string[];
  /** Solo al crear: el prefijo de su numeración general. */
  prefijo: string;
  /** Al editar: el prefijo de su numeración general y las demás numeraciones, solo para verlas. */
  prefijoActual: string | null;
  numeraciones: NumeracionDeForma[];
}

const FORMA_NUEVA = (): Omit<EdicionDeForma, 'abierta' | 'id'> => ({
  nombre: '',
  activa: true,
  tituloDelComprobante: 'Comprobante de venta',
  plantilla: 'ticket_80',
  admiteCredito: false,
  aplicaATodasLasCajas: true,
  aplicaATodosLosUsuarios: true,
  cajasElegidas: [],
  cajasPredeterminadas: [],
  usuarios: [],
  prefijo: '',
  prefijoActual: null,
  numeraciones: [],
});

/** La ventana abierta con los datos de la forma, o vacía si es nueva. */
export function edicionDe(forma?: FormaDeVenta): EdicionDeForma {
  if (!forma) return { abierta: true, id: null, ...FORMA_NUEVA() };
  const { cajas } = forma;
  return {
    abierta: true,
    id: forma.id,
    nombre: textoDeEdicion(forma.nombre),
    activa: forma.activa,
    tituloDelComprobante: forma.tituloDelComprobante,
    plantilla: forma.plantilla,
    admiteCredito: forma.admiteCredito,
    aplicaATodasLasCajas: forma.aplicaATodasLasCajas,
    aplicaATodosLosUsuarios: forma.aplicaATodosLosUsuarios,
    cajasElegidas: forma.aplicaATodasLasCajas ? [] : cajas.map((caja) => caja.cajaId),
    cajasPredeterminadas: cajas.filter((caja) => caja.predeterminada).map((caja) => caja.cajaId),
    usuarios: [...forma.usuarios],
    prefijo: '',
    prefijoActual: forma.prefijo,
    numeraciones: forma.numeraciones,
  };
}

/**
 * Las cajas con fila propia: las que la ofrecen (si no es de todas) y en las que es la predeterminada. Sin filas y sin
 * «todas», la forma no se ofrece en ninguna caja: nunca se deduce «todas» de una lista vacía.
 */
export function cajasDeLaForma(edicion: EdicionDeForma): FormaEnCaja[] {
  const ofrecidas = edicion.aplicaATodasLasCajas ? [] : edicion.cajasElegidas;
  const ids = [...new Set([...ofrecidas, ...edicion.cajasPredeterminadas])];
  return ids.map((cajaId) => ({ cajaId, predeterminada: edicion.cajasPredeterminadas.includes(cajaId) }));
}

/** Marca o desmarca un id en una lista, sin repetirlo. */
export const alternarId = (ids: string[], id: string, marcado: boolean): string[] =>
  marcado ? [...new Set([...ids, id])] : ids.filter((otro) => otro !== id);

/** Lo que se manda al servidor al cambiar la forma. */
export const datosDeForma = (edicion: EdicionDeForma): DatosForma => ({
  nombre: edicion.nombre,
  activa: edicion.activa,
  tituloDelComprobante: edicion.tituloDelComprobante,
  plantilla: edicion.plantilla,
  admiteCredito: edicion.admiteCredito,
  aplicaATodasLasCajas: edicion.aplicaATodasLasCajas,
  aplicaATodosLosUsuarios: edicion.aplicaATodosLosUsuarios,
  cajas: cajasDeLaForma(edicion),
  usuarios: edicion.aplicaATodosLosUsuarios ? [] : edicion.usuarios,
});

/** Lo que se manda al crear: lo mismo, con el prefijo de su numeración general. */
export const datosDeFormaNueva = (edicion: EdicionDeForma): DatosFormaNueva => ({
  ...datosDeForma(edicion),
  prefijo: edicion.prefijo,
});
