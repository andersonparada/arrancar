import { numeroRequerido, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosProductoSanitario, ProductoSanitario } from '../../servicios/productos-sanitarios.api';

export const OPCIONES_DE_TIPO = {
  vacuna: 'Vacuna',
  desparasitante: 'Desparasitante',
  antibiotico: 'Antibiótico',
  antiinflamatorio: 'Antiinflamatorio',
  vitamina: 'Vitamina',
  hormonal: 'Hormonal',
  otro: 'Otro',
};

export const OPCIONES_DE_UNIDAD_DE_DOSIS = {
  ml: 'ml',
  cc: 'cc',
  g: 'g',
  mg: 'mg',
  dosis: 'Dosis',
  tableta: 'Tableta',
  otra: 'Otra',
};

/** Lo que muestra cada campo de la ventana mientras se edita un producto sanitario. */
export interface EdicionDeProductoSanitario {
  abierta: boolean;
  id: string | null;
  nombre: string;
  tipo: 'vacuna' | 'desparasitante' | 'antibiotico' | 'antiinflamatorio' | 'vitamina' | 'hormonal' | 'otro';
  principioActivo: string;
  diasDeRetiroDeLeche: string | number;
  diasDeRetiroDeCarne: string | number;
  dosisSugerida: string | number;
  unidadDeDosis: 'ml' | 'cc' | 'g' | 'mg' | 'dosis' | 'tableta' | 'otra' | null;
  articuloId: string | null;
  activo: boolean;
}

const PRODUCTO_SANITARIO_NUEVO: Omit<EdicionDeProductoSanitario, 'abierta' | 'id'> = {
  nombre: '',
  tipo: 'vacuna',
  principioActivo: '',
  diasDeRetiroDeLeche: '',
  diasDeRetiroDeCarne: '',
  dosisSugerida: '',
  unidadDeDosis: null,
  articuloId: null,
  activo: true,
};

/** La ventana abierta con los datos del producto sanitario, o vacía si es nuevo. */
export function edicionDe(productoSanitario?: ProductoSanitario): EdicionDeProductoSanitario {
  if (!productoSanitario) return { abierta: true, id: null, ...PRODUCTO_SANITARIO_NUEVO };
  return {
    abierta: true,
    id: productoSanitario.id,
    nombre: textoDeEdicion(productoSanitario.nombre),
    tipo: productoSanitario.tipo,
    principioActivo: textoDeEdicion(productoSanitario.principioActivo),
    diasDeRetiroDeLeche: textoDeEdicion(productoSanitario.diasDeRetiroDeLeche),
    diasDeRetiroDeCarne: textoDeEdicion(productoSanitario.diasDeRetiroDeCarne),
    dosisSugerida: textoDeEdicion(productoSanitario.dosisSugerida),
    unidadDeDosis: productoSanitario.unidadDeDosis,
    articuloId: productoSanitario.articuloId,
    activo: productoSanitario.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeProductoSanitario = (edicion: EdicionDeProductoSanitario): DatosProductoSanitario => ({
  nombre: edicion.nombre,
  tipo: edicion.tipo,
  principioActivo: textoONulo(edicion.principioActivo),
  diasDeRetiroDeLeche: numeroRequerido(edicion.diasDeRetiroDeLeche),
  diasDeRetiroDeCarne: numeroRequerido(edicion.diasDeRetiroDeCarne),
  dosisSugerida: textoONulo(edicion.dosisSugerida),
  unidadDeDosis: edicion.unidadDeDosis,
  articuloId: edicion.articuloId,
  activo: edicion.activo,
});
