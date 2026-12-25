import type { DestinoDelCosto } from '../datos-de-puesto.js';
import type { AjusteDePersona } from './datos-de-la-cuota-minima.js';

/** Una parte del ajuste confirmado: a qué gasto va y de qué localidad; sin nombres de personas. */
export interface ParteDelAjuste {
  destino: DestinoDelCosto;
  localidadId: string | null;
  montoCentavos: number;
}

/** Los pesos del reparto: el estimado de cada persona; sin estimado, su salario; sin salario, por igual. */
function pesosDe(personas: readonly AjusteDePersona[]): number[] {
  const porEstimado = personas.map(({ ajusteCentavos }) => ajusteCentavos);
  if (porEstimado.some((peso) => peso > 0)) return porEstimado;
  const porSalario = personas.map(({ salarioCentavos }) => salarioCentavos);
  return porSalario.some((peso) => peso > 0) ? porSalario : personas.map(() => 1);
}

/** Centavos exactos en proporción a los pesos: los que sobran del redondeo van a los restos mayores. */
function enProporcion(total: number, pesos: readonly number[]): number[] {
  const suma = pesos.reduce((acumulado, peso) => acumulado + peso, 0);
  const exactos = pesos.map((peso) => (total * peso) / suma);
  const partes = exactos.map(Math.floor);
  const sobran = total - partes.reduce((acumulado, parte) => acumulado + parte, 0);
  const porResto = exactos.map((exacto, i) => ({ i, resto: exacto - partes[i]! })).sort((a, b) => b.resto - a.resto);
  for (const { i } of porResto.slice(0, sobran)) partes[i]! += 1;
  return partes;
}

/** El ajuste del portal, repartido entre las personas y sumado por destino y localidad. */
export function repartirElAjuste(total: number, personas: readonly AjusteDePersona[]): ParteDelAjuste[] {
  if (total <= 0 || personas.length === 0) return [];
  const montos = enProporcion(total, pesosDe(personas));
  const partes = new Map<string, ParteDelAjuste>();
  personas.forEach(({ destino, localidadId }, i) => {
    const llave = `${destino}|${localidadId ?? ''}`;
    const parte = partes.get(llave) ?? { destino, localidadId, montoCentavos: 0 };
    parte.montoCentavos += montos[i]!;
    partes.set(llave, parte);
  });
  return [...partes.values()].filter(({ montoCentavos }) => montoCentavos > 0);
}

/** Lo que del reparto es mano de obra de producción (lo que falta repartir entre las siembras). */
export const deProduccion = (partes: readonly ParteDelAjuste[]): number =>
  partes.filter(({ destino }) => destino === 'produccion').reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
