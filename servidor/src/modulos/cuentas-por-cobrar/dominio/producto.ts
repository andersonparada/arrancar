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
  /** La base legal de la exención (1 a 99); sin escribirla se conserva la que había. */
  escenarioDeExencion?: number | null;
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

export interface SituacionDelProducto {
  conVentas: boolean;
  hechoAlMomento?: boolean;
}

/** Un producto con ventas no cambia lo que descarga: la copia de cada línea ya lo guardó (§24.2). */
export class ProductoConVentas extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_con_ventas';
}

/** @throws ProductoInvalido si se pone base legal a lo gravado, o un número que no puede ser de la SAT. */
function exigirEscenarioDeExencion({ claseFiscal, escenarioDeExencion = null }: DatosDeProducto): void {
  if (escenarioDeExencion === null) return;
  const valido = Number.isInteger(escenarioDeExencion) && escenarioDeExencion >= 1 && escenarioDeExencion <= 99;
  if (claseFiscal === 'gravada' || !valido) {
    throw new ProductoInvalido('La base legal de la exención (1 a 99) va solo en lo que no lleva IVA.');
  }
}

/** Lo gravado no lo lleva; sin escribirlo se conserva el que había. */
function escenarioQueQueda(antes: DatosDeProducto, nuevos: DatosDeProducto): number | null {
  if (nuevos.claseFiscal === 'gravada') return null;
  const escrito = nuevos.escenarioDeExencion;
  return escrito === undefined ? (antes.escenarioDeExencion ?? null) : escrito;
}

type LoQueDescarga = Pick<PropiedadesDeProducto, 'tipo' | 'articuloId' | 'descarga'>;

function cambiaLoQueYaSeVendio(
  antes: LoQueDescarga,
  nuevos: LoQueDescarga,
  { hechoAlMomento = false }: SituacionDelProducto,
): boolean {
  if (nuevos.tipo !== antes.tipo || nuevos.articuloId !== antes.articuloId) return true;
  const pasaAReceta = hechoAlMomento && nuevos.tipo === 'platillo' && nuevos.descarga === 'receta';
  return nuevos.descarga !== antes.descarga && !pasaAReceta;
}

/** Revisa y normaliza lo que se escribió; el tipo manda sobre el artículo, la descarga y los componentes. */
function datosValidos(datos: DatosDeProducto): Omit<PropiedadesDeProducto, 'id' | 'empresaId'> {
  exigirArticuloSegunTipo(datos.tipo, datos.articuloId);
  const { precioAlVender = false, fueraDeBodega = false } = datos;
  exigirCasillasSegunTipo(datos.tipo, { precioAlVender, fueraDeBodega });
  const precio = exigirPrecio(datos.precio, { puedeSerCero: precioAlVender });
  exigirComponentesSegunTipo(datos.tipo, datos.componentes, precio);
  exigirEscenarioDeExencion(datos);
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
   * La receta de un platillo cambió de forma. Vale aunque tenga ventas: cada línea guardó la suya. Un artículo cuya
   * receta pasa a hacerse al momento queda como platillo: descontarlo de la bodega vendería sin sacar ingredientes.
   * @returns `false` si ya descargaba así o no le toca la receta.
   */
  cambiarFormaDeHacer(descarga: 'existencia' | 'receta'): boolean {
    const { tipo, descarga: actual } = this.propiedades;
    const leToca = tipo === 'platillo' || (tipo === 'articulo' && descarga === 'receta');
    if (!leToca || actual === descarga) return false;
    this.propiedades = { ...this.propiedades, tipo: 'platillo', descarga };
    return true;
  }

  /**
   * Con ventas solo cambia la descarga de un platillo cuyo artículo se hace al momento (`hechoAlMomento`): como al
   * cambiar la forma de la receta, cada línea ya vendida guardó la suya.
   * @throws ProductoConVentas si ya tiene ventas y se cambia su tipo, su artículo o su descarga.
   */
  cambiarDatos(datos: DatosDeProducto, situacion: SituacionDelProducto): void {
    const nuevos = datosValidos(datos);
    if (situacion.conVentas && cambiaLoQueYaSeVendio(this.propiedades, nuevos, situacion)) {
      throw new ProductoConVentas('El producto ya tiene ventas: su tipo, su artículo y su descarga no se cambian.');
    }
    const escenarioDeExencion = escenarioQueQueda(this.propiedades, nuevos);
    this.propiedades = { ...this.propiedades, ...nuevos, escenarioDeExencion };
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
