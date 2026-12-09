import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type RubroId = Identificador<'Rubro'>;

/** Lo que el usuario puede escribir de un rubro. */
export interface DatosDeRubro {
  nombre: string;
  orden: number;
  activo: boolean;
}

export interface PropiedadesDeRubro extends DatosDeRubro {
  id: RubroId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del rubro no cumple sus reglas. */
export class RubroInvalido extends DatoInvalido {
  readonly codigo = 'rubro_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new RubroInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeRubro): DatosDeRubro {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Rubro de la empresa. Sus reglas van aquí, en el dominio. */
export class Rubro extends Entidad<RubroId> {
  private constructor(private propiedades: PropiedadesDeRubro) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeRubro): Rubro {
    return new Rubro({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeRubro): Rubro {
    return new Rubro(propiedades);
  }

  cambiarDatos(datos: DatosDeRubro): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeRubro> {
    return { ...this.propiedades };
  }
}
