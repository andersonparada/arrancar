import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type FierroId = Identificador<'Fierro'>;

/** Lo que el usuario puede escribir de un fierro. */
export interface DatosDeFierro {
  nombre: string;
  numeroDeRegistro: string | null;
  fechaDeRegistro: string | null;
  registradoEn: string | null;
  titular: string | null;
  activo: boolean;
}

export interface PropiedadesDeFierro extends DatosDeFierro {
  id: FierroId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del fierro no cumple sus reglas. */
export class FierroInvalido extends DatoInvalido {
  readonly codigo = 'fierro_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new FierroInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeFierro): DatosDeFierro {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Fierro de la empresa. Sus reglas van aquí, en el dominio. */
export class Fierro extends Entidad<FierroId> {
  private constructor(private propiedades: PropiedadesDeFierro) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeFierro): Fierro {
    return new Fierro({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeFierro): Fierro {
    return new Fierro(propiedades);
  }

  cambiarDatos(datos: DatosDeFierro): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeFierro> {
    return { ...this.propiedades };
  }
}
