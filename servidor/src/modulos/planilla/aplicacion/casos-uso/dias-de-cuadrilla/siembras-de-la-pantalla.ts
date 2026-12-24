import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LugaresParaLabores } from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { FormaPropuesta } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

const NADA: LugaresParaLabores = { siembras: [], tiposDeLaborEnlazados: [] };

export async function lugaresDeLaPantalla(
  { cultivos }: DependenciasDeDias,
  operador: Operador,
  { localidadId, fecha }: dto.ConsultaDeLaPantalla,
): Promise<LugaresParaLabores> {
  if (!(await cultivos.activo(operador))) return NADA;
  return cultivos.lugares(operador, { localidadId, fecha });
}

/** Las labores de una siembra que ya no está abierta no se proponen (§8.3). */
export const tarjetasQueSeProponen = (
  tarjetas: dto.TarjetaDeLaPantalla[],
  { siembras }: LugaresParaLabores,
): dto.TarjetaDeLaPantalla[] =>
  tarjetas.filter(({ lugar }) => !lugar || siembras.some(({ cicloId }) => cicloId === lugar.cicloId));

/** Su costo no es de campo: el día no la anota en una siembra (§5.1). */
const DESTINOS_SIN_SIEMBRA: readonly (string | null)[] = ['administracion', 'ventas'];

/** Lo que de la forma ve la pantalla: nunca su labor ni cómo se le pone precio. */
export function formaDeLaPantalla(
  { usaJornalDeLaPersona: _, laborId, destinoDelCosto, ...forma }: FormaPropuesta,
  { siembras, tiposDeLaborEnlazados }: LugaresParaLabores,
): Omit<dto.FormaDeLaPantalla, 'tienePrecio'> {
  const enlazada = tiposDeLaborEnlazados.some(({ laborDePlanillaId }) => laborDePlanillaId === laborId);
  const seOfrece = siembras.length > 0 && enlazada && !DESTINOS_SIN_SIEMBRA.includes(destinoDelCosto);
  return { ...forma, ...(seOfrece ? { enSiembra: true as const } : {}) };
}
