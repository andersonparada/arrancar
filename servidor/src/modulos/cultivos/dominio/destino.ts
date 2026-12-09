import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type DestinoId = Identificador<'Destino'>;

/** Lo que el usuario puede escribir de un destino. */
export interface DatosDeDestino {
  nombre: string;
  activo: boolean;
}

export interface PropiedadesDeDestino extends DatosDeDestino {
  id: DestinoId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del destino no cumple sus reglas. */
export class DestinoInvalido extends DatoInvalido {
  readonly codigo = 'destino_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new DestinoInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeDestino): DatosDeDestino {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Destino de la empresa. Sus reglas van aquí, en el dominio. */
export class Destino extends Entidad<DestinoId> {
  private constructor(private propiedades: PropiedadesDeDestino) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeDestino): Destino {
    return new Destino({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeDestino): Destino {
    return new Destino(propiedades);
  }

  cambiarDatos(datos: DatosDeDestino): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeDestino> {
    return { ...this.propiedades };
  }
}
