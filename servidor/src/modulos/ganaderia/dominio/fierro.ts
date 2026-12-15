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
  /** Foto del fierro: archivo de `core.archivos` con dueño `ganaderia.fierros`. */
  imagenArchivoId: string | null;
  /** Documento del registro del fierro (PDF o foto), también con dueño `ganaderia.fierros`. */
  documentoArchivoId: string | null;
}

/** Cuál de los dos archivos del fierro. */
export type ArchivoDeFierro = 'imagen' | 'documento';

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
    return new Fierro({
      ...datosValidos(datos),
      empresaId,
      id: Identificador.nuevo(),
      imagenArchivoId: null,
      documentoArchivoId: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeFierro): Fierro {
    return new Fierro(propiedades);
  }

  cambiarDatos(datos: DatosDeFierro): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** El archivo que tiene ahora la imagen o el documento, o nulo. */
  archivoDe(cual: ArchivoDeFierro): string | null {
    return cual === 'imagen' ? this.propiedades.imagenArchivoId : this.propiedades.documentoArchivoId;
  }

  /** Deja el archivo nuevo en la imagen o el documento (el anterior ya no se usa) o, con nulo, los quita. */
  ponerArchivo(cual: ArchivoDeFierro, archivoId: string | null): void {
    this.propiedades =
      cual === 'imagen'
        ? { ...this.propiedades, imagenArchivoId: archivoId }
        : { ...this.propiedades, documentoArchivoId: archivoId };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeFierro> {
    return { ...this.propiedades };
  }
}
