/** El aguinaldo, persona por persona: lo devengado desde que entró hasta el 30 de noviembre, entre doce. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { q } from '../comunes.js';
import type { ClienteDeDemo } from '../cliente.js';
import { JORNAL, PRECIO_DE_LA_CAJA_CORTADA } from './datos.js';
import { diasDeCuadrilla } from './dias.js';
import type { Finca } from './finca.js';
import type { PlanDeLaFinca } from './plan.js';
import { recibosDe, RUTA, type Recibo } from './planillas.js';

/** La semana (desde el origen) en cuya planilla va: la del 30 de noviembre al 6 de diciembre. */
export const SEMANA_DEL_AGUINALDO = 4;
const PERIODO_DE_PRESTACION = '2025-12-01';
const SALARIO = ['salario_ordinario', 'septimo', 'destajo', 'salario_por_obra'];

export const salarioDe = ({ lineas }: Recibo): number =>
  lineas
    .filter(({ naturaleza }) => SALARIO.includes(naturaleza))
    .reduce((suma, { monto }) => suma + aCentavos(monto), 0);

/** El lunes 30 de noviembre: lo del jornal, o las cajas de quien cortó. */
export function delUltimoDia(plan: PlanDeLaFinca, posicion: number, fecha: string): number {
  const dia = diasDeCuadrilla(plan).find((uno) => uno.fecha === fecha);
  if (!dia) return 0;
  const corte = dia.tarjetas.find(({ cantidades }) => cantidades);
  const enElCorte = corte?.personas.indexOf(posicion) ?? -1;
  return enElCorte < 0 ? JORNAL : corte!.cantidades![enElCorte]! * PRECIO_DE_LA_CAJA_CORTADA;
}

/** Lo devengado antes de la planilla que lleva el aguinaldo, por ficha. */
export async function devengadoHasta(oficina: ClienteDeDemo, planillas: string[]): Promise<Map<string, number>> {
  const devengado = new Map<string, number>();
  for (const id of planillas) {
    for (const recibo of await recibosDe(oficina, id)) {
      devengado.set(recibo.trabajadorId, (devengado.get(recibo.trabajadorId) ?? 0) + salarioDe(recibo));
    }
  }
  return devengado;
}

export async function cargarAguinaldo(finca: Finca, planillaId: string): Promise<void> {
  const { oficina } = finca.actores;
  const conceptos = await finca.actores.duena.get<{ id: string; codigo: string }[]>('/api/planilla/conceptos');
  const conceptoId = conceptos.find(({ codigo }) => codigo === 'AGUINALDO')!.id;
  const planillas = await oficina.get<{ id: string }[]>(RUTA);
  const anteriores = planillas.map(({ id }) => id).filter((id) => id !== planillaId);
  const devengado = await devengadoHasta(oficina, anteriores);
  const fecha = finca.plan.calendario.semanasDePlanilla[SEMANA_DEL_AGUINALDO]!.desde;
  const novedades = finca.cuadrilla.jornaleros.map((trabajadorId, posicion) => {
    const total = devengado.get(trabajadorId)! + delUltimoDia(finca.plan, posicion, fecha);
    const monto = q(Math.round(total / 12));
    return { trabajadorId, fecha, clase: 'monto', conceptoId, monto, periodoDePrestacion: PERIODO_DE_PRESTACION };
  });
  await oficina.post(`${RUTA}/${planillaId}/novedades`, { novedades });
}
