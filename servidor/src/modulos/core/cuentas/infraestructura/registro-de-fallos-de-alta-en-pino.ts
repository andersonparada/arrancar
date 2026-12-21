import type { FastifyBaseLogger } from 'fastify';
import { codigoDePostgres } from '../../compartido/infraestructura/errores-de-postgres.js';
import type { RegistroDeFallosDeAlta } from '../aplicacion/puertos/lecturas-de-alta.js';

/**
 * Escribe en pino solo la clave del módulo y el SQLSTATE. El mensaje de un error de la base trae la consulta y sus
 * parámetros, y el campo no se llama `clave` porque el registro seguro lo censura.
 */
export class RegistroDeFallosDeAltaEnPino implements RegistroDeFallosDeAlta {
  constructor(private readonly registro: FastifyBaseLogger) {}

  fallo({ modulo, error }: { modulo: string; error: unknown }): void {
    this.registro.warn({ modulo, codigo: codigoDePostgres(error) }, 'Falló el estado de la instalación de un módulo');
  }
}
