import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

type ColumnaDeReferencia = Extract<Columna, { tipo: 'referencia' }>;

interface OpcionesDeProductos {
  cultivos: () => Promise<OpcionDeReferencia[]>;
  articulos: () => Promise<OpcionDeReferencia[]>;
  destinos: () => Promise<OpcionDeReferencia[]>;
}

const referencia = (
  clave: string,
  titulo: string,
  { requerido, campoDeNombre, tambienPorCodigo, opciones }: Omit<ColumnaDeReferencia, 'clave' | 'titulo' | 'tipo'>,
): Columna => ({ clave, titulo, requerido, tipo: 'referencia', campoDeNombre, tambienPorCodigo, opciones });

const datosDelProducto: Columna[] = [
  {
    clave: 'papel',
    titulo: 'Papel',
    requerido: true,
    tipo: 'lista',
    opciones: { principal: 'Principal', coproducto: 'Coproducto', subproducto: 'Subproducto' },
  },
  { clave: 'precioDeReferencia', titulo: 'Precio de referencia', requerido: false, tipo: 'decimal' },
  { clave: 'costosDeVentaEstimados', titulo: 'Costos de venta estimados', requerido: false, tipo: 'decimal' },
  { clave: 'cuentaEnProduccion', titulo: 'Cuenta en la producción', requerido: true, tipo: 'siNo' },
  { clave: 'mermaNormalPct', titulo: 'Merma normal (%)', requerido: false, tipo: 'decimal' },
];

/**
 * Las columnas del Excel de productos de los cultivos: una fila por producto, con el cultivo, el artículo y el
 * destino por su nombre (el artículo también por su código).
 */
export const columnasDeProductosDeCultivo = (opciones: OpcionesDeProductos): Columna[] => [
  referencia('cultivoId', 'Cultivo', {
    requerido: true,
    campoDeNombre: 'cultivoNombre',
    opciones: opciones.cultivos,
  }),
  referencia('articuloId', 'Artículo', {
    requerido: true,
    campoDeNombre: 'articuloNombre',
    tambienPorCodigo: true,
    opciones: opciones.articulos,
  }),
  referencia('destinoId', 'Destino', {
    requerido: false,
    campoDeNombre: 'destinoNombre',
    opciones: opciones.destinos,
  }),
  ...datosDelProducto,
];
