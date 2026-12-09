import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type VariedadId = Identificador<'Variedad'>;

/** Lo que el usuario puede escribir de una variedad. */
export interface DatosDeVariedad {
  nombre: string;
  activo: boolean;
}

export interface PropiedadesDeVariedad extends DatosDeVariedad {
  id: VariedadId;
  empresaId: Identificador<'Empresa'>;
  cultivoId: Identificador<'Cultivo'>;
}

/** Un dato de la variedad no cumple sus reglas. */
export class VariedadInvalida extends DatoInvalido {
  readonly codigo = 'variedad_invalida';
}

const LARGO_MAXIMO = 80;

function nombreValido(nombre: string): string {
  const limpio = nombre.trim();
  if (!limpio) throw new VariedadInvalida('Escriba "Nombre".');
  if (limpio.length > LARGO_MAXIMO) throw new VariedadInvalida(`El nombre no pasa de ${LARGO_MAXIMO} letras.`);
  return limpio;
}

/** Variedad de un cultivo de la empresa (por ejemplo, Burley o Criollo para el tabaco). */
export class Variedad extends Entidad<VariedadId> {
  private constructor(private propiedades: PropiedadesDeVariedad) {
    super(propiedades.id);
  }

  static crear(contexto: Pick<PropiedadesDeVariedad, 'empresaId' | 'cultivoId'>, datos: DatosDeVariedad): Variedad {
    return new Variedad({ ...contexto, ...datos, nombre: nombreValido(datos.nombre), id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeVariedad): Variedad {
    return new Variedad(propiedades);
  }

  cambiarDatos(datos: DatosDeVariedad): void {
    this.propiedades = { ...this.propiedades, ...datos, nombre: nombreValido(datos.nombre) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeVariedad> {
    return { ...this.propiedades };
  }
}
