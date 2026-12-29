import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  ProductoInvalido,
  descargaSegunTipo,
  exigirArticuloSegunTipo,
  exigirCasillasSegunTipo,
  exigirComponentesSegunTipo,
  exigirPrecio,
  textoObligatorio,
  textoOpcional,
  type ComponenteDeCombo,
  type DescargaDeProducto,
  type TipoDeProducto,
} from './reglas-de-producto.js';

export {
  ProductoInvalido,
  type ComponenteDeCombo,
  type DescargaDeProducto,
  type TipoDeProducto,
} from './reglas-de-producto.js';

export type ProductoId = Identificador<'Producto'>;
export type ClaseFiscalDeProducto = 'gravada' | 'exenta';

/** Lo que el usuario puede escribir de un producto; `descarga` nula significa «la que corresponde al tipo». */
export interface DatosDeProducto {
  nombre: string;
  codigo: string | null;
  tipo: TipoDeProducto;
  articuloId: string | null;
  descarga: DescargaDeProducto | null;
  precio: string;
  categoriaDeVenta: string | null;
  conceptoDeIngresoId: string | null;
  claseFiscal: ClaseFiscalDeProducto;
  activo: boolean;
  componentes: ComponenteDeCombo[];
  /** El precio se pacta en cada venta: `precio` es el menor que se acepta sin autorización. */
  precioAlVender?: boolean;
  /** Bien sin existencia que no se cuenta en la bodega: se vende aunque se controlen existencias. */
  fueraDeBodega?: boolean;
}

export interface PropiedadesDeProducto extends Omit<DatosDeProducto, 'descarga'> {
  id: ProductoId;
  empresaId: Identificador<'Empresa'>;
  descarga: DescargaDeProducto;
  precioAlVender: boolean;
  fueraDeBodega: boolean;
}

/** Un producto con ventas no cambia lo que descarga: la copia de cada línea ya lo guardó (§24.2). */
export class ProductoConVentas extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_con_ventas';
}

/** Revisa y normaliza lo que se escribió; el tipo manda sobre el artículo, la descarga y los componentes. */
function datosValidos(datos: DatosDeProducto): Omit<PropiedadesDeProducto, 'id' | 'empresaId'> {
  exigirArticuloSegunTipo(datos.tipo, datos.articuloId);
  const { precioAlVender = false, fueraDeBodega = false } = datos;
  exigirCasillasSegunTipo(datos.tipo, { precioAlVender, fueraDeBodega });
  const precio = exigirPrecio(datos.precio, { puedeSerCero: precioAlVender });
  exigirComponentesSegunTipo(datos.tipo, datos.componentes, precio);
  return {
    ...datos,
    precioAlVender,
    fueraDeBodega,
    nombre: textoObligatorio(datos.nombre, 'Nombre'),
    codigo: textoOpcional(datos.codigo),
    categoriaDeVenta: textoOpcional(datos.categoriaDeVenta),
    precio,
    descarga: descargaSegunTipo(datos.tipo, datos.descarga),
  };
}

/** Producto de la empresa. Sus reglas van aquí, en el dominio. */
export class Producto extends Entidad<ProductoId> {
  private constructor(private propiedades: PropiedadesDeProducto) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeProducto): Producto {
    return new Producto({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeProducto): Producto {
    return new Producto(propiedades);
  }

  /**
   * La receta de un platillo cambió de forma. Vale aunque tenga ventas: cada línea guardó la suya.
   * @returns `false` si ya descargaba así o no es un platillo.
   */
  cambiarFormaDeHacer(descarga: 'existencia' | 'receta'): boolean {
    if (this.propiedades.tipo !== 'platillo' || this.propiedades.descarga === descarga) return false;
    this.propiedades = { ...this.propiedades, descarga };
    return true;
  }

  /**
   * @throws ProductoConVentas si ya tiene ventas y se cambia su tipo, su artículo o su descarga.
   */
  cambiarDatos(datos: DatosDeProducto, { conVentas }: { conVentas: boolean }): void {
    const nuevos = datosValidos(datos);
    const { tipo, articuloId, descarga } = this.propiedades;
    if (conVentas && (nuevos.tipo !== tipo || nuevos.articuloId !== articuloId || nuevos.descarga !== descarga)) {
      throw new ProductoConVentas('El producto ya tiene ventas: su tipo, su artículo y su descarga no se cambian.');
    }
    this.propiedades = { ...this.propiedades, ...nuevos };
  }

  /**
   * Sigue vendiendo como bien sin existencia lo que antes descargaba (§24.2); el pasado no cambia porque cada línea
   * guardó su copia.
   * @throws ProductoInvalido si no es un artículo ni un platillo.
   */
  venderSinControl(): void {
    const { tipo, nombre } = this.propiedades;
    if (tipo !== 'articulo' && tipo !== 'platillo') {
      throw new ProductoInvalido(`«${nombre}» no lleva existencia: no hay nada que cambiar.`);
    }
    this.propiedades = { ...this.propiedades, tipo: 'bien_sin_existencia', articuloId: null, descarga: 'ninguna' };
  }

  /**
   * Un bien sin existencia pasa a descargar de un artículo; las ventas pasadas no se descargan (§24.2).
   * @throws ProductoInvalido si no es un bien sin existencia.
   */
  vincularArticulo(articuloId: string): void {
    const { tipo, nombre } = this.propiedades;
    if (tipo !== 'bien_sin_existencia') {
      throw new ProductoInvalido(`Solo un bien sin existencia se vincula a un artículo; «${nombre}» no lo es.`);
    }
    this.propiedades = {
      ...this.propiedades,
      tipo: 'articulo',
      articuloId,
      descarga: 'existencia',
      fueraDeBodega: false,
    };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeProducto> {
    return { ...this.propiedades, componentes: this.propiedades.componentes.map((c) => ({ ...c })) };
  }
}
