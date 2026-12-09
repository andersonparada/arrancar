import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosFierro, Fierro } from '../../servicios/fierros.api';

/** Lo que muestra cada campo de la ventana mientras se edita un fierro. */
export interface EdicionDeFierro {
  abierta: boolean;
  id: string | null;
  nombre: string;
  numeroDeRegistro: string;
  fechaDeRegistro: string;
  registradoEn: string;
  titular: string;
  activo: boolean;
}

const FIERRO_NUEVO: Omit<EdicionDeFierro, 'abierta' | 'id'> = {
  nombre: '',
  numeroDeRegistro: '',
  fechaDeRegistro: '',
  registradoEn: '',
  titular: '',
  activo: true,
};

/** La ventana abierta con los datos del fierro, o vacía si es nuevo. */
export function edicionDe(fierro?: Fierro): EdicionDeFierro {
  if (!fierro) return { abierta: true, id: null, ...FIERRO_NUEVO };
  return {
    abierta: true,
    id: fierro.id,
    nombre: textoDeEdicion(fierro.nombre),
    numeroDeRegistro: textoDeEdicion(fierro.numeroDeRegistro),
    fechaDeRegistro: textoDeEdicion(fierro.fechaDeRegistro),
    registradoEn: textoDeEdicion(fierro.registradoEn),
    titular: textoDeEdicion(fierro.titular),
    activo: fierro.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeFierro = (edicion: EdicionDeFierro): DatosFierro => ({
  nombre: edicion.nombre,
  numeroDeRegistro: textoONulo(edicion.numeroDeRegistro),
  fechaDeRegistro: textoONulo(edicion.fechaDeRegistro),
  registradoEn: textoONulo(edicion.registradoEn),
  titular: textoONulo(edicion.titular),
  activo: edicion.activo,
});
