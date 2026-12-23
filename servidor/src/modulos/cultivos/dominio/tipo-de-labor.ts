import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type TipoDeLaborId = Identificador<'TipoDeLabor'>;

/** Lo que el usuario puede escribir de un tipo de labor. */
export interface DatosDeTipoDeLabor {
  nombre: string;
  rubroId: string;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  esTransformacion: boolean;
  activo: boolean;
  /** Cómo se suele pagar a destajo (caja, sarta…); sin definir, se conserva la que tenía. */
  unidadSugerida?: string | null;
}

export interface PropiedadesDeTipoDeLabor extends DatosDeTipoDeLabor {
  unidadSugerida: string | null;
  id: TipoDeLaborId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del tipo de labor no cumple sus reglas. */
export class TipoDeLaborInvalido extends DatoInvalido {
  readonly codigo = 'tipo_de_labor_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new TipoDeLaborInvalido(`Escriba "${campo}".`);
  return limpio;
}

const LARGO_DE_UNIDAD = 30;

/** La unidad recortada; en blanco es «sin unidad». */
function unidadValida(unidad: string | null): string | null {
  const limpia = unidad?.trim() || null;
  if (limpia && limpia.length > LARGO_DE_UNIDAD)
    throw new TipoDeLaborInvalido(`"Unidad de pago sugerida" admite hasta ${LARGO_DE_UNIDAD} caracteres.`);
  return limpia;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos({ unidadSugerida, ...datos }: DatosDeTipoDeLabor) {
  const limpios = { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
  return unidadSugerida === undefined ? limpios : { ...limpios, unidadSugerida: unidadValida(unidadSugerida) };
}

/** Tipo de labor de la empresa. Sus reglas van aquí, en el dominio. */
export class TipoDeLabor extends Entidad<TipoDeLaborId> {
  private constructor(private propiedades: PropiedadesDeTipoDeLabor) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeTipoDeLabor): TipoDeLabor {
    return new TipoDeLabor({ unidadSugerida: null, ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeTipoDeLabor): TipoDeLabor {
    return new TipoDeLabor(propiedades);
  }

  cambiarDatos(datos: DatosDeTipoDeLabor): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Pone la unidad de pago sugerida a una labor que no la tiene; devuelve si cambió. */
  sugerirUnidad(unidad: string): boolean {
    if (this.propiedades.unidadSugerida) return false;
    this.propiedades = { ...this.propiedades, unidadSugerida: unidadValida(unidad) };
    return true;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeTipoDeLabor> {
    return { ...this.propiedades };
  }
}
