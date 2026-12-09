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
}

export interface PropiedadesDeTipoDeLabor extends DatosDeTipoDeLabor {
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

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeTipoDeLabor): DatosDeTipoDeLabor {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Tipo de labor de la empresa. Sus reglas van aquí, en el dominio. */
export class TipoDeLabor extends Entidad<TipoDeLaborId> {
  private constructor(private propiedades: PropiedadesDeTipoDeLabor) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeTipoDeLabor): TipoDeLabor {
    return new TipoDeLabor({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeTipoDeLabor): TipoDeLabor {
    return new TipoDeLabor(propiedades);
  }

  cambiarDatos(datos: DatosDeTipoDeLabor): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeTipoDeLabor> {
    return { ...this.propiedades };
  }
}
