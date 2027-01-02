import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosCategoria, Categoria } from '../../servicios/categorias.api';

export const OPCIONES_DE_TIPO_DE_INVENTARIO_POR_OMISION = {
  mercaderia: 'Mercadería',
  materia_prima: 'Materia prima',
  suministros: 'Suministros',
  producto_en_proceso: 'Producto en proceso',
  producto_terminado: 'Producto terminado',
  repuestos: 'Repuestos',
  empaques: 'Empaques',
};

/** Lo que muestra cada campo de la ventana mientras se edita una categoría. */
export interface EdicionDeCategoria {
  abierta: boolean;
  id: string | null;
  nombre: string;
  /** Vacío hasta que la persona elige: proponer «Mercadería» supone un comercio. */
  tipoDeInventarioPorOmision: DatosCategoria['tipoDeInventarioPorOmision'] | '';
  activo: boolean;
}

const CATEGORIA_NUEVO: Omit<EdicionDeCategoria, 'abierta' | 'id'> = {
  nombre: '',
  tipoDeInventarioPorOmision: '',
  activo: true,
};

/** Para qué sirve lo de cada tipo, en palabras de todos los días. */
const AYUDAS_DE_TIPO: Partial<Record<DatosCategoria['tipoDeInventarioPorOmision'], string>> = {
  mercaderia: 'Lo que compra para vender igual',
  suministros: 'Lo que usa en el trabajo: abono, medicina, combustible',
  producto_terminado: 'Lo que usted produce o cosecha',
};

/** La ayuda del tipo elegido; sin elegir, las tres que más se confunden. */
export function ayudaDelTipo(tipo: EdicionDeCategoria['tipoDeInventarioPorOmision']): string {
  if (tipo !== '') return AYUDAS_DE_TIPO[tipo] ?? '';
  return Object.entries(AYUDAS_DE_TIPO)
    .map(([clave, ayuda]) => `${OPCIONES_DE_TIPO_DE_INVENTARIO_POR_OMISION[clave as 'mercaderia']}: ${ayuda}.`)
    .join(' ');
}

/** El error que se detecta sin preguntar al servidor: falta elegir para qué es. */
export const erroresDeCategoria = (edicion: EdicionDeCategoria): Record<string, string> =>
  edicion.tipoDeInventarioPorOmision === '' ? { tipoDeInventarioPorOmision: 'Elija para qué es.' } : {};

/** La ventana abierta con los datos de la categoría, o vacía si es nuevo. */
export function edicionDe(categoria?: Categoria): EdicionDeCategoria {
  if (!categoria) return { abierta: true, id: null, ...CATEGORIA_NUEVO };
  return {
    abierta: true,
    id: categoria.id,
    nombre: textoDeEdicion(categoria.nombre),
    tipoDeInventarioPorOmision: categoria.tipoDeInventarioPorOmision,
    activo: categoria.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeCategoria = (edicion: EdicionDeCategoria): DatosCategoria => ({
  nombre: edicion.nombre,
  tipoDeInventarioPorOmision: edicion.tipoDeInventarioPorOmision as DatosCategoria['tipoDeInventarioPorOmision'],
  activo: edicion.activo,
});
