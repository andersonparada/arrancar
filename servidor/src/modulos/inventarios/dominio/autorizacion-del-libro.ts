import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type AutorizacionDelLibroId = Identificador<'AutorizacionDelLibro'>;

/** Lo que el usuario puede escribir de una autorización del libro. */
export interface DatosDeAutorizacionDelLibro {
  numeroDeAutorizacion: string;
  fechaDeAutorizacion: string;
  folioDesde: number;
  folioHasta: number;
}

export interface PropiedadesDeAutorizacionDelLibro extends DatosDeAutorizacionDelLibro {
  id: AutorizacionDelLibroId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato de la autorización del libro no cumple sus reglas. */
export class AutorizacionDelLibroInvalido extends DatoInvalido {
  readonly codigo = 'autorizacion_del_libro_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new AutorizacionDelLibroInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los folios empiezan en 1 y el inicial no pasa del final (§5.21). */
function exigirFoliosValidos({ folioDesde, folioHasta }: DatosDeAutorizacionDelLibro): void {
  if (!Number.isInteger(folioDesde) || !Number.isInteger(folioHasta) || folioDesde < 1)
    throw new AutorizacionDelLibroInvalido('Los folios son números enteros desde el 1.');
  if (folioDesde > folioHasta)
    throw new AutorizacionDelLibroInvalido('El folio inicial no puede ser mayor que el folio final.');
}

/** Los textos obligatorios no pueden quedar vacíos y los folios deben ser un rango válido. */
function datosValidos(datos: DatosDeAutorizacionDelLibro): DatosDeAutorizacionDelLibro {
  exigirFoliosValidos(datos);
  return { ...datos, numeroDeAutorizacion: textoObligatorio(datos.numeroDeAutorizacion, 'Número de autorización') };
}

/** Autorización del libro de la empresa. Sus reglas van aquí, en el dominio. */
export class AutorizacionDelLibro extends Entidad<AutorizacionDelLibroId> {
  private constructor(private propiedades: PropiedadesDeAutorizacionDelLibro) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeAutorizacionDelLibro): AutorizacionDelLibro {
    return new AutorizacionDelLibro({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeAutorizacionDelLibro): AutorizacionDelLibro {
    return new AutorizacionDelLibro(propiedades);
  }

  cambiarDatos(datos: DatosDeAutorizacionDelLibro): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeAutorizacionDelLibro> {
    return { ...this.propiedades };
  }
}
