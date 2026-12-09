import { numeroONulo, textoDeEdicion, textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type {
  CategoriaToxicologica,
  DatosDeInsumo,
  DatosDeInsumoRegistrados,
} from '../../servicios/datos-de-insumos.api';

/** Lo que muestra cada campo de la ventana mientras se editan los datos de un insumo. */
export interface EdicionDeDatosDeInsumo {
  abierta: boolean;
  /** Vacío mientras es un insumo nuevo; al editar, el artículo ya no se cambia. */
  articuloId: string | null;
  articuloNombre: string;
  ingredienteActivo: string;
  registro: string;
  diasDeCarencia: string;
  diasDeReingreso: string;
  categoriaToxicologica: CategoriaToxicologica | null;
  dosisPorHectarea: string;
}

export const CATEGORIAS_TOXICOLOGICAS: Record<CategoriaToxicologica, string> = {
  ia: 'Ia · Extremadamente peligroso',
  ib: 'Ib · Altamente peligroso',
  ii: 'II · Moderadamente peligroso',
  iii: 'III · Ligeramente peligroso',
  iv: 'IV · Poco peligroso',
  u: 'U · Improbable que presente peligro',
};

const NUEVO = {
  articuloId: null,
  articuloNombre: '',
  ingredienteActivo: '',
  registro: '',
  diasDeCarencia: '',
  diasDeReingreso: '',
  categoriaToxicologica: null,
  dosisPorHectarea: '',
} satisfies Omit<EdicionDeDatosDeInsumo, 'abierta'>;

/** La ventana abierta con los datos del insumo, o vacía si se va a registrar uno nuevo. */
export function edicionDe(insumo?: DatosDeInsumoRegistrados): EdicionDeDatosDeInsumo {
  if (!insumo) return { abierta: true, ...NUEVO };
  return {
    abierta: true,
    articuloId: insumo.articuloId,
    articuloNombre: insumo.articuloNombre,
    ingredienteActivo: textoDeEdicion(insumo.ingredienteActivo),
    registro: textoDeEdicion(insumo.registro),
    diasDeCarencia: textoDeEdicion(insumo.diasDeCarencia),
    diasDeReingreso: textoDeEdicion(insumo.diasDeReingreso),
    categoriaToxicologica: insumo.categoriaToxicologica,
    dosisPorHectarea: textoDeEdicion(insumo.dosisPorHectarea),
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los días como números. */
export const datosDeInsumo = (edicion: EdicionDeDatosDeInsumo): DatosDeInsumo => ({
  ingredienteActivo: textoONulo(edicion.ingredienteActivo),
  registro: textoONulo(edicion.registro),
  diasDeCarencia: numeroONulo(edicion.diasDeCarencia),
  diasDeReingreso: numeroONulo(edicion.diasDeReingreso),
  categoriaToxicologica: edicion.categoriaToxicologica,
  dosisPorHectarea: textoONulo(edicion.dosisPorHectarea),
});

/** Los artículos activos que se pueden elegir al registrar un insumo nuevo, por nombre. */
export function opcionesDeArticulos(articulos: readonly ArticuloParaProducto[]): OpcionDeRegistro[] {
  const opciones = articulos
    .filter((articulo) => articulo.activo)
    .map((articulo) => ({ valor: articulo.id as string | null, texto: `${articulo.nombre} (${articulo.codigo})` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));
  return [{ valor: null, texto: 'Elija un artículo' }, ...opciones];
}
