import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CantidadPropuesta, DatosDeForma, FormaDeLabor, FormaDePagoDeLabor } from '../../servicios/labores.tipos';

export interface EdicionDeForma {
  /** Nulo al crear. */
  id: string | null;
  forma: FormaDePagoDeLabor;
  variante: string;
  unidad: string;
  medida: string;
  /** Solo por día o por hora: paga el jornal de cada persona en vez de un precio. */
  pagaElJornal: boolean;
  seSumaAlDia: boolean;
  cantidadPropuesta: CantidadPropuesta;
  /** No se edita aquí: se conserva el que tenga. */
  m2PorUnidad: string | null;
  predeterminada: boolean;
}

export const edicionDeFormaNueva = (): EdicionDeForma => ({
  id: null,
  forma: 'dia',
  variante: '',
  unidad: '',
  medida: '',
  pagaElJornal: true,
  seSumaAlDia: false,
  cantidadPropuesta: 'por_persona',
  m2PorUnidad: null,
  predeterminada: false,
});

export const edicionDeForma = (forma: FormaDeLabor): EdicionDeForma => ({
  id: forma.id,
  forma: forma.forma,
  variante: textoDeEdicion(forma.variante),
  unidad: textoDeEdicion(forma.unidad),
  medida: textoDeEdicion(forma.medida),
  pagaElJornal: forma.usaJornalDeLaPersona,
  seSumaAlDia: forma.seSumaAlDia,
  cantidadPropuesta: forma.cantidadPropuesta,
  m2PorUnidad: forma.m2PorUnidad,
  predeterminada: forma.predeterminada,
});

/** Solo viaja lo que corresponde a la forma elegida: lo escrito para otra se descarta. */
export function datosDeForma(edicion: EdicionDeForma): DatosDeForma {
  const esDestajo = edicion.forma === 'destajo';
  return {
    forma: edicion.forma,
    variante: textoONulo(edicion.variante),
    unidad: esDestajo ? textoONulo(edicion.unidad) : null,
    medida: edicion.forma === 'dia' ? textoONulo(edicion.medida) : null,
    usaJornalDeLaPersona: !esDestajo && edicion.pagaElJornal,
    seSumaAlDia: esDestajo && edicion.seSumaAlDia,
    cantidadPropuesta: esDestajo ? edicion.cantidadPropuesta : 'por_persona',
    m2PorUnidad: esDestajo ? edicion.m2PorUnidad : null,
    predeterminada: edicion.predeterminada,
  };
}

/** La forma recién creada: la que no estaba antes. */
export const formaNueva = (antes: readonly { id: string }[], despues: readonly FormaDeLabor[]): FormaDeLabor | null =>
  despues.find((forma) => !antes.some((anterior) => anterior.id === forma.id)) ?? null;
