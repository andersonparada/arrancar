import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDePotrero, Potrero } from '../../servicios/potreros.api';

/** Lo que muestra la ventana mientras se editan los datos ganaderos de un potrero. */
export interface EdicionDePotrero {
  abierta: boolean;
  parcelaId: string | null;
  /** Para el título de la ventana: de qué potrero se trata. */
  nombre: string;
  tipoDePasto: string;
  fuenteDeAgua: string;
  capacidadUa: string | number;
  diasDeDescanso: string | number;
  observaciones: string;
}

export const potreroCerrado = (): EdicionDePotrero => ({
  abierta: false,
  parcelaId: null,
  nombre: '',
  tipoDePasto: '',
  fuenteDeAgua: '',
  capacidadUa: '',
  diasDeDescanso: '',
  observaciones: '',
});

/** La ventana abierta con lo que el potrero ya tiene. */
export const edicionDePotrero = (potrero: Potrero): EdicionDePotrero => ({
  abierta: true,
  parcelaId: potrero.parcelaId,
  nombre: potrero.nombre,
  tipoDePasto: textoDeEdicion(potrero.tipoDePasto),
  fuenteDeAgua: textoDeEdicion(potrero.fuenteDeAgua),
  capacidadUa: textoDeEdicion(potrero.capacidadUa),
  diasDeDescanso: textoDeEdicion(potrero.diasDeDescanso),
  observaciones: textoDeEdicion(potrero.observaciones),
});

/** Lo que se manda al servidor: lo vacío como `null` y los días como número. */
export const datosDePotrero = (edicion: EdicionDePotrero): DatosDePotrero => ({
  tipoDePasto: textoONulo(edicion.tipoDePasto),
  fuenteDeAgua: textoONulo(edicion.fuenteDeAgua),
  capacidadUa: textoONulo(edicion.capacidadUa),
  diasDeDescanso: numeroONulo(edicion.diasDeDescanso),
  observaciones: textoONulo(edicion.observaciones),
});
