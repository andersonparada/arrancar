import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador, type CuentaId } from '../../core/compartido/dominio/identificador.js';
import { NombreDeFormatoInvalido } from './errores-de-impresion.js';
import type { ClaveDePlantilla } from './formatos-de-cheque/clave-de-plantilla.js';
import type { PruebaConfirmada } from './prueba-confirmada.js';

export type FormatoGuardadoId = Identificador<'FormatoDeCheque'>;

const MAXIMO_DEL_NOMBRE = 80;

/** Lo que escribe quien arma un formato: una plantilla de fábrica y lo que difiere de ella. */
export interface DatosDeFormatoGuardado {
  nombre: string;
  base: ClaveDePlantilla;
  ajustes: Record<string, unknown>;
}

export interface PropiedadesDeFormatoGuardado extends DatosDeFormatoGuardado {
  id: FormatoGuardadoId;
  /** Es de la cuenta suscriptora: la impresora de la oficina sirve a todas sus empresas. */
  cuentaId: CuentaId;
  /** La versión de la base en que se fijó el formato; solo cambia al adoptar otra o al cambiar de base. */
  versionDeBase: number;
  /** Huella del formato resuelto (base + cuenta) cuando se confirmó la prueba. Está probado si sigue siendo la actual. */
  huellaProbada: string | null;
  /** Quién confirmó la prueba (S-7). */
  probadoPor: string | null;
  /** Cuándo se confirmó la prueba; dato informativo (lo que vale es la huella). */
  probadoEn: Date | null;
  activo: boolean;
}

/** @throws NombreDeFormatoInvalido si el nombre queda vacío o pasa de 80 caracteres. */
function datosValidos(datos: DatosDeFormatoGuardado): DatosDeFormatoGuardado {
  const nombre = datos.nombre.trim();
  if (!nombre || nombre.length > MAXIMO_DEL_NOMBRE) throw new NombreDeFormatoInvalido(MAXIMO_DEL_NOMBRE);
  return { ...datos, nombre };
}

/**
 * Un formato de impresión de cheques de la cuenta: una versión de una base de la instalación y sus ajustes. La prueba de
 * alineación no se borra al cambiar algo: vale mientras la huella del formato resuelto sea la que se probó (así,
 * deshacer un cambio la recupera). Los ajustes los revisa quien llama; aquí solo van las reglas del formato mismo.
 */
export class FormatoGuardado extends Entidad<FormatoGuardadoId> {
  private constructor(private propiedades: PropiedadesDeFormatoGuardado) {
    super(propiedades.id);
  }

  static crear(cuentaId: CuentaId, datos: DatosDeFormatoGuardado, versionDeBase: number): FormatoGuardado {
    return new FormatoGuardado({
      ...datosValidos(datos),
      cuentaId,
      versionDeBase,
      id: Identificador.nuevo(),
      huellaProbada: null,
      probadoPor: null,
      probadoEn: null,
      activo: true,
    });
  }

  static reconstruir(propiedades: PropiedadesDeFormatoGuardado): FormatoGuardado {
    return new FormatoGuardado(propiedades);
  }

  /** Cambia el nombre, la base (con su versión) o los ajustes. La prueba no se toca: se compara por huella. */
  cambiarDatos(datos: DatosDeFormatoGuardado, versionDeBase: number): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos), versionDeBase };
  }

  /** Pasa a otra versión de la misma base. */
  adoptarVersion(versionDeBase: number): void {
    this.propiedades = { ...this.propiedades, versionDeBase };
  }

  /** La prueba de alineación quedó bien para esta huella. */
  marcarProbado({ huella, por, cuando }: PruebaConfirmada): void {
    this.propiedades = { ...this.propiedades, huellaProbada: huella, probadoPor: por, probadoEn: cuando };
  }

  inactivar(): void {
    this.propiedades = { ...this.propiedades, activo: false };
  }

  reactivar(): void {
    this.propiedades = { ...this.propiedades, activo: true };
  }

  get estaActivo(): boolean {
    return this.propiedades.activo;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeFormatoGuardado> {
    return { ...this.propiedades };
  }
}
