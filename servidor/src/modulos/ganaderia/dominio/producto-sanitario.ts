import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type ProductoSanitarioId = Identificador<'ProductoSanitario'>;

export const TIPOS_DE_PRODUCTO_SANITARIO = [
  'vacuna',
  'desparasitante',
  'antibiotico',
  'antiinflamatorio',
  'vitamina',
  'hormonal',
  'otro',
] as const;

export const UNIDADES_DE_DOSIS = ['ml', 'cc', 'g', 'mg', 'dosis', 'tableta', 'otra'] as const;

export type TipoDeProductoSanitario = (typeof TIPOS_DE_PRODUCTO_SANITARIO)[number];
export type UnidadDeDosis = (typeof UNIDADES_DE_DOSIS)[number];

/** Máximo de días de retiro que se registra para la leche o la carne. */
export const MAXIMO_DE_DIAS_DE_RETIRO = 365;

/** Lo que el usuario puede escribir de un producto sanitario. */
export interface DatosDeProductoSanitario {
  nombre: string;
  tipo: TipoDeProductoSanitario;
  principioActivo: string | null;
  diasDeRetiroDeLeche: number;
  diasDeRetiroDeCarne: number;
  dosisSugerida: string | null;
  unidadDeDosis: UnidadDeDosis | null;
  /** El artículo de Inventarios del que sale el producto al aplicarlo (GAN-10). */
  articuloId: string | null;
  activo: boolean;
}

export interface PropiedadesDeProductoSanitario extends DatosDeProductoSanitario {
  id: ProductoSanitarioId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del producto sanitario no cumple sus reglas. */
export class ProductoSanitarioInvalido extends DatoInvalido {
  readonly codigo = 'producto_sanitario_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new ProductoSanitarioInvalido(`Escriba "${campo}".`);
  return limpio;
}

function revisarRetiro(dias: number, campo: string): void {
  if (!Number.isInteger(dias) || dias < 0 || dias > MAXIMO_DE_DIAS_DE_RETIRO)
    throw new ProductoSanitarioInvalido(`"${campo}" va de 0 a ${MAXIMO_DE_DIAS_DE_RETIRO} días.`);
}

/** La dosis sugerida es mayor que cero y va siempre con su unidad (o las dos faltan). */
function revisarDosis({ dosisSugerida, unidadDeDosis }: DatosDeProductoSanitario): void {
  if ((dosisSugerida === null) !== (unidadDeDosis === null))
    throw new ProductoSanitarioInvalido('La dosis sugerida y su unidad van juntas: escriba las dos o ninguna.');
  if (dosisSugerida !== null && !(Number(dosisSugerida) > 0))
    throw new ProductoSanitarioInvalido('La dosis sugerida debe ser mayor que cero.');
}

/** Los textos obligatorios no pueden quedar vacíos y los números deben estar en su rango. */
function datosValidos(datos: DatosDeProductoSanitario): DatosDeProductoSanitario {
  revisarRetiro(datos.diasDeRetiroDeLeche, 'Días de retiro de leche');
  revisarRetiro(datos.diasDeRetiroDeCarne, 'Días de retiro de carne');
  revisarDosis(datos);
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Producto sanitario de la empresa. Sus reglas van aquí, en el dominio. */
export class ProductoSanitario extends Entidad<ProductoSanitarioId> {
  private constructor(private propiedades: PropiedadesDeProductoSanitario) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeProductoSanitario): ProductoSanitario {
    return new ProductoSanitario({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeProductoSanitario): ProductoSanitario {
    return new ProductoSanitario(propiedades);
  }

  cambiarDatos(datos: DatosDeProductoSanitario): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeProductoSanitario> {
    return { ...this.propiedades };
  }
}
