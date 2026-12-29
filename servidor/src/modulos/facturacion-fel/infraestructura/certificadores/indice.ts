import type { ClienteHttpSaliente } from '../../../core/compartido/aplicacion/cliente-http-saliente.js';
import type { CertificadorFel } from '../../aplicacion/puertos/certificador-fel.js';
import { CertificadorSimulado } from './simulador/certificador-simulado.js';

/**
 * Los certificadores programados. Agregar uno es una carpeta, una línea aquí y pasar la prueba de contrato; sin
 * migración. No se programa ninguna clase real sin su manual.
 */
const PROGRAMADOS: readonly ((transporte: ClienteHttpSaliente) => CertificadorFel)[] = [
  () => new CertificadorSimulado(),
];

export function crearCertificadores(transporte: ClienteHttpSaliente): ReadonlyMap<string, CertificadorFel> {
  return new Map(PROGRAMADOS.map((crear) => crear(transporte)).map((uno) => [uno.clave, uno]));
}
