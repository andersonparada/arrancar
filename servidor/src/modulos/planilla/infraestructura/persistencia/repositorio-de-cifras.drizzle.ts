import type { BaseDatos, Ejecutor } from '../../../core/base-datos/conexion.js';
import {
  hayUnidadDeTrabajoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * Base de los repositorios de las tablas de cifras de la ley. Son de toda la instalación y cualquiera las lee, así que
 * una lectura sirve con o sin unidad de trabajo: dentro de una usa su transacción y, fuera, la conexión directa.
 */
export abstract class RepositorioDeCifrasDrizzle {
  constructor(private readonly bd: BaseDatos) {}

  protected get conexion(): Ejecutor {
    return hayUnidadDeTrabajoEnCurso() ? transaccionEnCurso() : this.bd;
  }

  /** Escribir exige la unidad de trabajo del caso de uso (la política de `insert` mira al usuario de la transacción). */
  protected get transaccion() {
    return transaccionEnCurso();
  }
}
