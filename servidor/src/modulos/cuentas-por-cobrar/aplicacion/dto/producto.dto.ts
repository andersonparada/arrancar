import type {
  ClaseFiscalDeProducto,
  ComponenteDeCombo,
  DescargaDeProducto,
  TipoDeProducto,
} from '../../dominio/producto.js';

/** Un componente de un combo, con el nombre del producto para mostrarlo. */
export interface ComponenteDeComboDto extends ComponenteDeCombo {
  productoNombre: string;
}

/** Producto tal como lo ve el usuario en pantalla. */
export interface ProductoDto {
  id: string;
  nombre: string;
  codigo: string | null;
  tipo: TipoDeProducto;
  articuloId: string | null;
  articuloNombre: string | null;
  descarga: DescargaDeProducto;
  precio: string;
  categoriaDeVenta: string | null;
  conceptoDeIngresoId: string | null;
  conceptoDeIngresoNombre: string | null;
  claseFiscal: ClaseFiscalDeProducto;
  /** La base legal de la exención que se imprime al facturar; nula en lo gravado. */
  escenarioDeExencion: number | null;
  activo: boolean;
  componentes: ComponenteDeComboDto[];
  /** El precio se pacta en cada venta: `precio` es el menor que se acepta sin autorización. */
  precioAlVender: boolean;
  /** «No pasa por bodega»: un bien sin existencia que se vende aunque se controlen existencias. */
  fueraDeBodega: boolean;
}

/** Lo que se recibe para registrar o cambiar un producto, ya validado en su forma. */
export interface SolicitudDeProducto extends Omit<
  ProductoDto,
  | 'id'
  | 'articuloNombre'
  | 'conceptoDeIngresoNombre'
  | 'componentes'
  | 'descarga'
  | 'precioAlVender'
  | 'fueraDeBodega'
  | 'escenarioDeExencion'
> {
  escenarioDeExencion?: number | null;
  precioAlVender?: boolean;
  fueraDeBodega?: boolean;
  /** Solo se escribe en un platillo (existencia o receta); en los demás tipos la fija el tipo. */
  descarga: DescargaDeProducto | null;
  componentes: ComponenteDeCombo[];
}
