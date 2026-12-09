import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { Dpi } from '../../core/compartido/dominio/objetos-valor/dpi.js';

export type JornaleroId = Identificador<'Jornalero'>;

/** Lo que el usuario puede escribir de un jornalero. */
export interface DatosDeJornalero {
  nombre: string;
  dpi: Dpi | null;
  /** Tercero de la cuenta con quien se identifica al jornalero (opcional). */
  terceroId: string | null;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  activo: boolean;
}

export interface PropiedadesDeJornalero extends DatosDeJornalero {
  id: JornaleroId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del jornalero no cumple sus reglas. */
export class JornaleroInvalido extends DatoInvalido {
  readonly codigo = 'jornalero_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new JornaleroInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** El número de afiliación son dígitos y solo lo tiene quien está afiliado al IGSS (§22.1). */
function exigirAfiliacion(datos: DatosDeJornalero): void {
  const numero = datos.numeroDeAfiliacion;
  if (numero === null) return;
  if (!datos.afiliadoIgss)
    throw new JornaleroInvalido('Solo un jornalero afiliado al IGSS tiene número de afiliación.');
  if (!/^\d{1,20}$/.test(numero)) throw new JornaleroInvalido('El número de afiliación lleva solo dígitos.');
}

/** Los textos obligatorios no pueden quedar vacíos y la afiliación debe ser coherente. */
function datosValidos(datos: DatosDeJornalero): DatosDeJornalero {
  exigirAfiliacion(datos);
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Jornalero de la empresa. Sus reglas van aquí, en el dominio. */
export class Jornalero extends Entidad<JornaleroId> {
  private constructor(private propiedades: PropiedadesDeJornalero) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeJornalero): Jornalero {
    return new Jornalero({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeJornalero): Jornalero {
    return new Jornalero(propiedades);
  }

  cambiarDatos(datos: DatosDeJornalero): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeJornalero> {
    return { ...this.propiedades };
  }
}
