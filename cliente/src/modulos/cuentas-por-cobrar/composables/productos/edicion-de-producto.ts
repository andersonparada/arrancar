import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosProducto, DescargaDeProducto, Producto, TipoDeProducto } from '../../servicios/productos.api';

export const OPCIONES_DE_TIPO: Record<TipoDeProducto, string> = {
  articulo: 'Artículo de bodega',
  platillo: 'Platillo',
  servicio: 'Servicio',
  bien_sin_existencia: 'Bien sin control de existencia',
  combo: 'Combo',
};

/** Una línea para explicar cada tipo, para que quien registra elija sin tener que preguntar. */
export const AYUDA_DE_TIPO: Record<TipoDeProducto, string> = {
  articulo: 'Se vende un artículo que ya existe en la bodega y al vender se descuenta su existencia.',
  platillo: 'Un platillo de menú: al vender se descuenta la existencia del artículo o los ingredientes de su receta.',
  servicio: 'Un trabajo o servicio: no descuenta nada de la bodega.',
  bien_sin_existencia: 'Algo que se vende pero no se controla en bodega: no descuenta nada.',
  combo: 'Varios productos que se venden juntos a un solo precio, que se reparte entre sus componentes.',
};

export const OPCIONES_DE_DESCARGA = {
  existencia: 'Descontar la existencia del artículo',
  receta: 'Descontar los ingredientes de la receta',
};

export const OPCIONES_DE_CLASE_FISCAL = { gravada: 'Gravada', exenta: 'Exenta' };

/** Un componente mientras se edita el combo: el producto aún puede estar sin elegir. */
export interface ComponenteEnEdicion {
  productoId: string | null;
  cantidad: string;
}

/** Lo que muestra cada campo del formulario mientras se edita un producto. */
export interface EdicionDeProducto {
  abierta: boolean;
  id: string | null;
  nombre: string;
  codigo: string;
  tipo: TipoDeProducto;
  articuloId: string | null;
  descarga: DescargaDeProducto;
  precio: string | number;
  categoriaDeVenta: string;
  conceptoDeIngresoId: string | null;
  claseFiscal: 'gravada' | 'exenta';
  /** El número de la base legal como texto; vacío es «sin ella» y sin definir no se manda (se conserva). */
  escenarioDeExencion?: string;
  activo: boolean;
  componentes: ComponenteEnEdicion[];
  precioAlVender: boolean;
  fueraDeBodega: boolean;
}

const COMPONENTE_NUEVO = (): ComponenteEnEdicion => ({ productoId: null, cantidad: '1' });

const PRODUCTO_NUEVO = (): Omit<EdicionDeProducto, 'abierta' | 'id'> => ({
  nombre: '',
  codigo: '',
  tipo: 'servicio',
  articuloId: null,
  descarga: 'existencia',
  precio: '',
  categoriaDeVenta: '',
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  precioAlVender: false,
  fueraDeBodega: false,
});

/** Artículo y platillo se atan a un artículo de la bodega; los demás tipos no. */
export const llevaArticulo = (tipo: TipoDeProducto): boolean => tipo === 'articulo' || tipo === 'platillo';

/** Cuando cambia el tipo, deja solo lo que ese tipo usa: sin artículo, descarga ni componentes que ya no valen. */
export function ajustarAlTipo(edicion: EdicionDeProducto): void {
  if (!llevaArticulo(edicion.tipo)) edicion.articuloId = null;
  if (edicion.tipo !== 'platillo') edicion.descarga = 'existencia';
  if (edicion.tipo !== 'bien_sin_existencia') edicion.fueraDeBodega = false;
  if (edicion.tipo === 'combo') edicion.precioAlVender = false;
  if (edicion.tipo !== 'combo') edicion.componentes = [];
  else if (edicion.componentes.length === 0) edicion.componentes = [COMPONENTE_NUEVO()];
}

/** Sin el dato en lo leído no se toca: el servidor conserva el que tenga. */
const exencionLeida = ({ escenarioDeExencion }: Producto) =>
  escenarioDeExencion === undefined ? {} : { escenarioDeExencion: textoDeEdicion(escenarioDeExencion) };

/** La ventana abierta con los datos del producto, o vacía si es nuevo. */
export function edicionDe(producto?: Producto): EdicionDeProducto {
  if (!producto) return { abierta: true, id: null, ...PRODUCTO_NUEVO() };
  return {
    abierta: true,
    id: producto.id,
    nombre: textoDeEdicion(producto.nombre),
    codigo: textoDeEdicion(producto.codigo),
    tipo: producto.tipo,
    articuloId: producto.articuloId,
    descarga: producto.tipo === 'platillo' && producto.descarga === 'receta' ? 'receta' : 'existencia',
    // Sin menor precio fijado se guarda 0: la casilla se muestra vacía.
    precio: producto.precioAlVender && Number(producto.precio) === 0 ? '' : textoDeEdicion(producto.precio),
    precioAlVender: producto.precioAlVender ?? false,
    fueraDeBodega: producto.fueraDeBodega ?? false,
    categoriaDeVenta: textoDeEdicion(producto.categoriaDeVenta),
    conceptoDeIngresoId: producto.conceptoDeIngresoId,
    claseFiscal: producto.claseFiscal,
    ...exencionLeida(producto),
    activo: producto.activo,
    componentes: producto.componentes.map(({ productoId, cantidad }) => ({ productoId, cantidad })),
  };
}

/** Agrega una línea vacía al combo. */
export const agregarComponente = (edicion: EdicionDeProducto): void => {
  edicion.componentes.push(COMPONENTE_NUEVO());
};

/** Quita una línea del combo. */
export const quitarComponente = (edicion: EdicionDeProducto, indice: number): void => {
  edicion.componentes.splice(indice, 1);
};

/** Lo gravado no lleva base legal. */
function exencionPedida({ claseFiscal, escenarioDeExencion }: EdicionDeProducto) {
  if (escenarioDeExencion === undefined) return {};
  const numero = claseFiscal === 'exenta' && escenarioDeExencion ? Number(escenarioDeExencion) : null;
  return { escenarioDeExencion: numero };
}

/** Lo que se manda al servidor: lo vacío como `null`, sin líneas de combo en blanco. */
export const datosDeProducto = (edicion: EdicionDeProducto): DatosProducto => ({
  nombre: edicion.nombre,
  codigo: textoONulo(edicion.codigo),
  tipo: edicion.tipo,
  articuloId: llevaArticulo(edicion.tipo) ? edicion.articuloId : null,
  descarga: edicion.tipo === 'platillo' ? edicion.descarga : null,
  precio: textoDeEdicion(edicion.precio) || (edicion.precioAlVender ? '0' : ''),
  precioAlVender: edicion.precioAlVender,
  fueraDeBodega: edicion.fueraDeBodega,
  categoriaDeVenta: textoONulo(edicion.categoriaDeVenta),
  conceptoDeIngresoId: edicion.conceptoDeIngresoId,
  claseFiscal: edicion.claseFiscal,
  ...exencionPedida(edicion),
  activo: edicion.activo,
  componentes:
    edicion.tipo === 'combo'
      ? edicion.componentes
          .filter((componente) => componente.productoId)
          .map((componente) => ({ productoId: componente.productoId!, cantidad: textoDeEdicion(componente.cantidad) }))
      : [],
});
