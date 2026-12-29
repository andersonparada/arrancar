import { numeroRequerido, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosRubro, MedidaDeRubro, Rubro } from '../../servicios/rubros.api';

/** Lo que muestra cada campo de la ventana mientras se edita un rubro. */
export interface EdicionDeRubro {
  abierta: boolean;
  id: string | null;
  nombre: string;
  grupo: string;
  orden: string | number;
  mide: MedidaDeRubro;
  mueveDinero: boolean;
  pagaIva: boolean;
  activo: boolean;
  sentido: 'entra' | 'sale';
  esDePlanilla: boolean;
  /** «Mueve dinero» y «paga IVA» como estaban; `null` si es nuevo. */
  antes: { mueveDinero: boolean; pagaIva: boolean } | null;
  motivo: string;
}

const RUBRO_NUEVO: Omit<EdicionDeRubro, 'abierta' | 'id'> = {
  antes: null,
  motivo: '',
  nombre: '',
  grupo: '',
  orden: '',
  mide: 'gasto',
  mueveDinero: true,
  pagaIva: true,
  activo: true,
  sentido: 'sale',
  esDePlanilla: false,
};

/** La ventana abierta con los datos del rubro, o vacía si es nuevo. */
export function edicionDe(rubro?: Rubro): EdicionDeRubro {
  if (!rubro) return { abierta: true, id: null, ...RUBRO_NUEVO };
  return {
    abierta: true,
    id: rubro.id,
    nombre: textoDeEdicion(rubro.nombre),
    grupo: textoDeEdicion(rubro.grupo),
    orden: textoDeEdicion(rubro.orden),
    mide: rubro.mide,
    mueveDinero: rubro.mueveDinero,
    pagaIva: rubro.pagaIva,
    activo: rubro.activo,
    sentido: rubro.sentido ?? 'sale',
    esDePlanilla: rubro.esDePlanilla,
    antes: { mueveDinero: rubro.mueveDinero, pagaIva: rubro.pagaIva },
    motivo: '',
  };
}

/** Cambiar cómo cuenta para el dinero puede pedir motivo (si el rubro ya está en un presupuesto en uso). */
export const cambiaElDinero = ({ antes, mueveDinero, pagaIva }: EdicionDeRubro): boolean =>
  !!antes && (antes.mueveDinero !== mueveDinero || antes.pagaIva !== pagaIva);

/** La planilla solo puede ir en un rubro de gasto o de solo dinero. */
export const admitePlanilla = (mide: MedidaDeRubro): boolean => mide === 'gasto' || mide === 'solo_dinero';

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeRubro = (edicion: EdicionDeRubro): DatosRubro => ({
  nombre: edicion.nombre,
  grupo: textoONulo(edicion.grupo),
  orden: numeroRequerido(edicion.orden),
  mide: edicion.mide,
  mueveDinero: edicion.mueveDinero,
  pagaIva: edicion.pagaIva,
  activo: edicion.activo,
  sentido: edicion.mide === 'solo_dinero' ? edicion.sentido : null,
  esDePlanilla: admitePlanilla(edicion.mide) && edicion.esDePlanilla,
  ...(cambiaElDinero(edicion) ? { motivo: textoONulo(edicion.motivo) } : {}),
});

/** El siguiente número de orden, para que no haya que pensarlo. */
export const siguienteOrden = (rubros: readonly Rubro[]): number =>
  Math.min(999, rubros.reduce((mayor, rubro) => Math.max(mayor, rubro.orden), 0) + 1);
