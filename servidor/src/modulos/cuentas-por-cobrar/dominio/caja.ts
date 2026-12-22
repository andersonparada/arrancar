import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CajaDirectaIntocable, CajaInvalida } from './errores-de-cajas.js';

export type CajaId = Identificador<'Caja'>;

/** `con_turno` es una caja física con turnos; `directa` es la de sistema para vender sin caja (una por empresa). */
export type ClaseDeCaja = 'con_turno' | 'directa';

/** Lo que el usuario puede escribir de una caja. */
export interface DatosDeCaja {
  nombre: string;
  /** Nulo: la caja no es de una localidad en particular. */
  localidadId: string | null;
  /** Nulo: solo hace falta para vender lo que descarga existencias (§24.2). */
  bodegaId: string | null;
  activa: boolean;
}

export interface PropiedadesDeCaja extends DatosDeCaja {
  id: CajaId;
  empresaId: Identificador<'Empresa'>;
  clase: ClaseDeCaja;
}

const LARGO_MAXIMO_DEL_NOMBRE = 80;

/** Recorta el nombre y exige que no quede vacío ni pase del largo permitido. */
function nombreValido(texto: string): string {
  const nombre = texto.trim();
  if (!nombre) throw new CajaInvalida('Escriba "Nombre".');
  if (nombre.length > LARGO_MAXIMO_DEL_NOMBRE)
    throw new CajaInvalida(`El nombre lleva hasta ${LARGO_MAXIMO_DEL_NOMBRE} caracteres.`);
  return nombre;
}

/** Caja de la empresa. Sus reglas van aquí, en el dominio. */
export class Caja extends Entidad<CajaId> {
  private constructor(private propiedades: PropiedadesDeCaja) {
    super(propiedades.id);
  }

  /** Las cajas que crea el usuario son siempre con turno: la directa la crea el alta de la empresa. */
  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeCaja): Caja {
    const nombre = nombreValido(datos.nombre);
    return new Caja({ ...datos, nombre, empresaId, clase: 'con_turno', id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeCaja): Caja {
    return new Caja(propiedades);
  }

  get esDirecta(): boolean {
    return this.propiedades.clase === 'directa';
  }

  get activa(): boolean {
    return this.propiedades.activa;
  }

  /**
   * De la caja directa solo se cambian la bodega (de la que descarga, §24.2) y la localidad.
   * @throws CajaDirectaIntocable si se cambia el nombre o se inactiva la caja directa.
   */
  cambiarDatos(datos: DatosDeCaja): void {
    if (this.esDirecta && (datos.nombre.trim() !== this.propiedades.nombre || !datos.activa)) {
      throw new CajaDirectaIntocable();
    }
    this.propiedades = { ...this.propiedades, ...datos, nombre: nombreValido(datos.nombre) };
  }

  /** @throws CajaDirectaIntocable si es la caja directa. */
  exigirQueSeaEditable(): void {
    if (this.esDirecta) throw new CajaDirectaIntocable();
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeCaja> {
    return { ...this.propiedades };
  }
}
