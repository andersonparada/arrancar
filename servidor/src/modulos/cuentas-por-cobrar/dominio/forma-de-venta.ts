import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirNombreSinPalabrasProhibidas } from './titulo-permitido.js';

export type FormaDeVentaId = Identificador<'FormaDeVenta'>;

/** Los únicos títulos que puede llevar el comprobante de una forma de control: no hay texto libre (§4.6). */
export const TITULOS_DE_COMPROBANTE = [
  'Comprobante de venta',
  'Nota de venta',
  'Ticket',
  'Comprobante de pedido',
] as const;
export const PLANTILLAS_DE_COMPROBANTE = ['ticket_58', 'ticket_80', 'media_carta'] as const;
export type TituloDeComprobante = (typeof TITULOS_DE_COMPROBANTE)[number];
export type PlantillaDeComprobante = (typeof PLANTILLAS_DE_COMPROBANTE)[number];

/** En qué caja se ofrece la forma, y si es la que esa caja usa por omisión. */
export interface FormaEnCaja {
  cajaId: string;
  predeterminada: boolean;
}

/**
 * Lo que el usuario escribe de una forma de control. Con «aplica a todas» apagado, solo las cajas y los usuarios de la
 * lista pueden usarla; sin filas, nadie (§3.3): nunca se deduce «todas» de una lista vacía.
 */
export interface DatosDeForma {
  nombre: string;
  activa: boolean;
  tituloDelComprobante: TituloDeComprobante;
  plantilla: PlantillaDeComprobante;
  admiteCredito: boolean;
  aplicaATodasLasCajas: boolean;
  aplicaATodosLosUsuarios: boolean;
  cajas: FormaEnCaja[];
  usuarios: string[];
}

export interface PropiedadesDeForma extends DatosDeForma {
  id: FormaDeVentaId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato de la forma de venta no cumple sus reglas. */
export class FormaInvalida extends DatoInvalido {
  readonly codigo = 'forma_invalida';
}

const repetidos = (valores: readonly string[]) => new Set(valores).size !== valores.length;

function nombreValido(texto: string): string {
  const nombre = texto.trim();
  if (nombre.length < 1 || nombre.length > 80) throw new FormaInvalida('El nombre lleva de 1 a 80 caracteres.');
  exigirNombreSinPalabrasProhibidas(nombre);
  return nombre;
}

function datosValidos(datos: DatosDeForma): DatosDeForma {
  if (!TITULOS_DE_COMPROBANTE.includes(datos.tituloDelComprobante)) {
    throw new FormaInvalida('Elija uno de los títulos del comprobante.');
  }
  if (!PLANTILLAS_DE_COMPROBANTE.includes(datos.plantilla)) throw new FormaInvalida('Elija una plantilla válida.');
  if (repetidos(datos.cajas.map((caja) => caja.cajaId))) throw new FormaInvalida('Una caja no puede repetirse.');
  if (repetidos(datos.usuarios)) throw new FormaInvalida('Un usuario no puede repetirse.');
  return { ...datos, nombre: nombreValido(datos.nombre) };
}

/** Forma de venta **de control** (sin FEL): cómo se documenta una venta con un comprobante interno (§3). */
export class FormaDeVenta extends Entidad<FormaDeVentaId> {
  private constructor(private propiedades: PropiedadesDeForma) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeForma): FormaDeVenta {
    return new FormaDeVenta({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeForma): FormaDeVenta {
    return new FormaDeVenta(propiedades);
  }

  get activa(): boolean {
    return this.propiedades.activa;
  }

  /**
   * Si la forma se ofrece a esa caja y a ese usuario (§3.3): se deben cumplir las dos condiciones, y «sin filas» es
   * nadie: nunca se deduce «todas» de una lista vacía.
   */
  admiteVenderEn({ cajaId, usuarioId }: { cajaId: string; usuarioId: string }): boolean {
    const { aplicaATodasLasCajas, aplicaATodosLosUsuarios, cajas, usuarios } = this.propiedades;
    const enLaCaja = aplicaATodasLasCajas || cajas.some((caja) => caja.cajaId === cajaId);
    const delUsuario = aplicaATodosLosUsuarios || usuarios.includes(usuarioId);
    return enLaCaja && delUsuario;
  }

  cambiarDatos(datos: DatosDeForma): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeForma> {
    const { cajas, usuarios } = this.propiedades;
    return { ...this.propiedades, cajas: cajas.map((caja) => ({ ...caja })), usuarios: [...usuarios] };
  }
}
