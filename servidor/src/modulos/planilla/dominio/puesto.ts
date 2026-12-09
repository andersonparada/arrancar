import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { normalizarConceptosDePuesto } from './conceptos-de-puesto.js';
import type { DatosDePuesto } from './datos-de-puesto.js';
import { validarDatosDePuesto } from './reglas-de-puesto.js';

export type PuestoId = Identificador<'Puesto'>;

export interface PropiedadesDePuesto extends DatosDePuesto {
  id: PuestoId;
  empresaId: Identificador<'Empresa'>;
}

function datosValidos(datos: DatosDePuesto): DatosDePuesto {
  return { ...validarDatosDePuesto(datos), conceptos: normalizarConceptosDePuesto(datos.conceptos) };
}

/**
 * La plantilla de lo que se pacta con quien ocupa un puesto (`docs/modulos/diseno-planilla.md` §21): tipo de pago,
 * periodicidad, salario, jornada, destino del costo y conceptos por omisión. Una condición la **copia**; cambiar el
 * puesto no cambia a nadie. Sus reglas van aquí; lo que depende del catálogo de conceptos, en los casos de uso.
 */
export class Puesto extends Entidad<PuestoId> {
  private constructor(private propiedades: PropiedadesDePuesto) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDePuesto): Puesto {
    return new Puesto({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDePuesto): Puesto {
    return new Puesto(propiedades);
  }

  /** Cambia lo escrito; si está inactivo sigue inactivo (para eso están `inactivar` y `reactivar`). */
  cambiarDatos(datos: Omit<DatosDePuesto, 'activo'>): void {
    this.propiedades = { ...this.propiedades, ...datosValidos({ ...datos, activo: this.propiedades.activo }) };
  }

  inactivar(): void {
    this.propiedades = { ...this.propiedades, activo: false };
  }

  reactivar(): void {
    this.propiedades = { ...this.propiedades, activo: true };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDePuesto> {
    return { ...this.propiedades };
  }
}
