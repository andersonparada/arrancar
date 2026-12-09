import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { numeroImpreso } from '../../../dominio/numero-impreso.js';
import type { NumeracionDto, NumeracionRegistradaDto } from '../../dto/numeracion.dto.js';
import { veTodasLasCajas, type DependenciasDeNumeraciones } from './dependencias-de-numeraciones.js';

type Dependencias = Pick<DependenciasDeNumeraciones, 'cajas' | 'correlativos' | 'reloj'>;

/** La clave del correlativo de una numeración: con cada numeración nueva, otra, así un prefijo eliminado se libera. */
export const claveDeCorrelativo = (numeracionId: string) => `cuentas-por-cobrar.numeraciones.${numeracionId}`;

/**
 * Suma a cada numeración su próximo número y cómo se imprimirá. El de una numeración de caja solo sale si quien
 * pregunta tiene acceso a esa caja o ve todas; el de una general sale para cualquiera que vea las numeraciones, porque
 * cualquier vendedor ya ve esos números en sus propios comprobantes (§25.10).
 */
export async function presentarNumeraciones(
  { cajas, correlativos, reloj }: Dependencias,
  operador: Operador,
  registradas: readonly NumeracionRegistradaDto[],
): Promise<NumeracionDto[]> {
  const fecha = await reloj.hoy(operador);
  const asignadas = veTodasLasCajas(operador) ? null : new Set(await cajas.asignadasA(operador.usuarioId));
  const presentadas: NumeracionDto[] = [];
  for (const numeracion of registradas) {
    const visible = numeracion.cajaId === null || asignadas === null || asignadas.has(numeracion.cajaId);
    if (!visible) {
      presentadas.push({ ...numeracion, proximoNumero: null, vistaPrevia: null });
      continue;
    }
    const proximo = await correlativos.proximo(claveDeCorrelativo(numeracion.id), fecha);
    presentadas.push({
      ...numeracion,
      proximoNumero: proximo.numero,
      vistaPrevia: numeroImpreso(numeracion.prefijo, proximo),
    });
  }
  return presentadas;
}
