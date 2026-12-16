import type { FastifyBaseLogger } from 'fastify';
import { codigoDePostgres } from '../../compartido/infraestructura/errores-de-postgres.js';
import type { FalloDeUnPaso, RegistroDeFallosDeLaGuia } from '../aplicacion/puertos/registro-de-fallos-de-la-guia.js';

/**
 * Escribe en pino solo `paso`, `empresaId` y `codigo` de PostgreSQL. El campo no se llama `clave` porque el registro
 * seguro lo censura.
 */
export class RegistroDeFallosEnPino implements RegistroDeFallosDeLaGuia {
  constructor(private readonly registro: FastifyBaseLogger) {}

  fallo(datos: FalloDeUnPaso): void {
    this.registro.warn(
      { paso: datos.paso, empresaId: datos.empresaId, codigo: codigoDePostgres(datos.error) },
      'Falló un paso de la guía',
    );
  }
}
