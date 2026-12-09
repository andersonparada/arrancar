import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { Especie } from './especies.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type RazaId = Identificador<'Raza'>;

/** Lo que el usuario puede escribir de una raza. */
export interface DatosDeRaza {
  nombre: string;
  especie: Especie;
  activo: boolean;
}

export interface PropiedadesDeRaza extends DatosDeRaza {
  id: RazaId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato de la raza no cumple sus reglas. */
export class RazaInvalido extends DatoInvalido {
  readonly codigo = 'raza_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new RazaInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeRaza): DatosDeRaza {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Raza de la empresa. Sus reglas van aquí, en el dominio. */
export class Raza extends Entidad<RazaId> {
  private constructor(private propiedades: PropiedadesDeRaza) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeRaza): Raza {
    return new Raza({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeRaza): Raza {
    return new Raza(propiedades);
  }

  cambiarDatos(datos: DatosDeRaza): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeRaza> {
    return { ...this.propiedades };
  }
}
