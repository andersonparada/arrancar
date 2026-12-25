import type { LineaCalculada } from '../calculo/salida.js';
import type { Afectaciones } from '../naturalezas.js';
import { acumular } from './por-pesos.js';
import type { Bolsa } from './tipos.js';
import type { TrabajoOrdenado } from './trabajo-ordenado.js';

/** La base de la que sale cada aporte y provisión; lo que no está aquí (cuotas omitidas o asumidas) es de la persona. */
const BASE_DE: Readonly<Record<string, keyof Afectaciones>> = {
  igss_patronal: 'afectaSeguridadSocial',
  irtra: 'afectaSeguridadSocial',
  intecap: 'afectaSeguridadSocial',
  provision_aguinaldo: 'afectaAguinaldoBono14',
  provision_bono_14: 'afectaAguinaldoBono14',
  provision_vacaciones: 'afectaVacaciones',
  provision_indemnizacion: 'afectaIndemnizacion',
};

/** Cuota patronal y provisiones: según la base que cada labor aportó. */
export function pesosDeLaCarga(
  { naturaleza }: LineaCalculada,
  ingresos: readonly { linea: LineaCalculada; bolsa: Bolsa }[],
  trabajo: TrabajoOrdenado,
): Bolsa {
  const base = BASE_DE[naturaleza];
  const pesos: Bolsa = new Map();
  if (base === undefined) return pesos;
  for (const { linea, bolsa } of ingresos) if (linea.afectaciones[base]) acumular(pesos, bolsa);
  return trabajo.ordenar(pesos);
}
