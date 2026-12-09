import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type GrupoDePagoId = Identificador<'GrupoDePago'>;

/** Lo que el usuario puede escribir de un grupo de pago. */
export interface DatosDeGrupoDePago {
  codigo: string;
  nombre: string;
  periodicidad: 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
  fechaAncla: string;
  /** Si tiene localidad, también limita por la localidad de quien mira (§5.12). */
  localidadId: string | null;
  activo: boolean;
}

export interface PropiedadesDeGrupoDePago extends DatosDeGrupoDePago {
  id: GrupoDePagoId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del grupo de pago no cumple sus reglas. */
export class GrupoDePagoInvalido extends DatoInvalido {
  readonly codigo = 'grupo_de_pago_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new GrupoDePagoInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** El código va en mayúsculas, con letras, dígitos y guiones, hasta 12. */
function codigoValido(codigo: string): string {
  const limpio = textoObligatorio(codigo, 'Código').toUpperCase();
  if (!/^[A-Z0-9-]{1,12}$/.test(limpio)) {
    throw new GrupoDePagoInvalido('El código lleva de 1 a 12 letras, dígitos o guiones, sin espacios.');
  }
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeGrupoDePago): DatosDeGrupoDePago {
  const nombre = textoObligatorio(datos.nombre, 'Nombre');
  if (nombre.length > 80) throw new GrupoDePagoInvalido('El nombre lleva hasta 80 letras.');
  return { ...datos, codigo: codigoValido(datos.codigo), nombre };
}

/** Grupo de pago de la empresa. Sus reglas van aquí, en el dominio. */
export class GrupoDePago extends Entidad<GrupoDePagoId> {
  private constructor(private propiedades: PropiedadesDeGrupoDePago) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeGrupoDePago): GrupoDePago {
    return new GrupoDePago({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeGrupoDePago): GrupoDePago {
    return new GrupoDePago(propiedades);
  }

  cambiarDatos(datos: DatosDeGrupoDePago): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeGrupoDePago> {
    return { ...this.propiedades };
  }
}
