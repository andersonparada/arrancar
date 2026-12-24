/** Cada semana: la oficina calcula, la dueña aprueba, y se paga con retiro, reparto y constancia. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { FIESTAS_DE_LA_FINCA, habil, type SemanaDePlanilla } from '../calendario.js';
import { q, type Hecho as HechoDeDemo } from '../comunes.js';
import { cargarAguinaldo, SEMANA_DEL_AGUINALDO } from './aguinaldo.js';
import type { ClienteDeDemo } from '../cliente.js';
import type { Finca } from './finca.js';
import { pagarConNota } from './notas.js';
import type { PlanDeLaFinca } from './plan.js';

export const RUTA = '/api/planilla/planillas';

export interface Recibo {
  id: string;
  trabajadorId: string;
  periodoDesde: string;
  neto: string;
  diasLaborados: string;
  baseSeguridadSocial: string;
  lineas: { codigo: string; monto: string; naturaleza: string }[];
}

export const recibosDe = (cliente: ClienteDeDemo, planillaId: string): Promise<Recibo[]> =>
  cliente.get<Recibo[]>(`${RUTA}/${planillaId}/recibos`);

async function pagarSemana(finca: Finca, planillaId: string, fecha: string): Promise<void> {
  const { oficina } = finca.actores;
  const recibos = await recibosDe(oficina, planillaId);
  const total = recibos.reduce((suma, { neto }) => suma + aCentavos(neto), 0);
  // El efectivo lo lleva ella: solo quien lo lleva marca las entregas.
  const { usuario } = await oficina.get<{ usuario: { id: string } }>('/api/sesion');
  const retiro = await oficina.post<{ id: string }>('/api/planilla/retiros', {
    ...{ forma: 'nota_de_debito', cuentaBancariaId: finca.cuentaBancariaId, monto: q(total), fecha },
    ...{ custodioUsuarioId: usuario.id, referencia: 'Planilla de la semana' },
  });
  const pago = await oficina.post<{ id: string }>(`/api/planilla/retiros/${retiro.id}/repartir`, {
    reciboIds: recibos.map(({ id }) => id),
    fecha,
  });
  await oficina.post(`/api/planilla/pagos/${pago.id}/entregas`, {
    entregas: recibos.map(({ id }) => ({ reciboId: id, constancia: 'firma' })),
  });
  await oficina.post(`/api/planilla/retiros/${retiro.id}/liquidar`, { devuelto: '0.00', faltante: '0.00', fecha });
}

interface Semana extends SemanaDePlanilla {
  /** 0 es la primera desde el origen. */
  numero: number;
  fechaDePago: string;
}

async function procesar(finca: Finca, semana: Semana): Promise<void> {
  const { oficina, duena } = finca.actores;
  const { desde, hasta, fechaDePago, aprobada, numero } = semana;
  const { id } = await oficina.post<{ id: string }>(RUTA, {
    ...{ grupoDePagoId: finca.cuadrilla.grupoDePagoId, desde, hasta, fechaDePago },
  });
  if (numero === SEMANA_DEL_AGUINALDO) await cargarAguinaldo(finca, id);
  await oficina.post(`${RUTA}/${id}/calcular`, {});
  if (!aprobada) return;
  await duena.post(`${RUTA}/${id}/aprobar`, {});
  await pagarSemana(finca, id, fechaDePago);
}

/** La semana se paga el lunes siguiente; la que queda sin aprobar se calcula el día de la demo. */
function hechoDe(plan: PlanDeLaFinca, semana: SemanaDePlanilla, numero: number): HechoDeDemo<Finca> {
  const lunes = habil(sumarDias(semana.desde, 7), FIESTAS_DE_LA_FINCA);
  const fechaDePago = semana.aprobada ? lunes : plan.dia;
  return { fecha: fechaDePago, hacer: (finca) => procesar(finca, { ...semana, numero, fechaDePago }) };
}

interface PlanillaListada {
  id: string;
  mesDeSeguridadSocial: string;
  estado: string;
}

/** La cuota laboral y la patronal de esos recibos, tal como salieron. */
export const cuotasDe = (recibos: Recibo[]): number =>
  recibos
    .flatMap((recibo) => recibo.lineas)
    .filter(({ codigo }) => codigo === 'IGSS_LABORAL' || codigo === 'IGSS_PATRONAL')
    .reduce((suma, { monto }) => suma + aCentavos(monto), 0);

async function cuotasDelMes(finca: Finca, mes: string): Promise<number> {
  const planillas = await finca.actores.oficina.get<PlanillaListada[]>(RUTA);
  let total = 0;
  for (const planilla of planillas.filter((una) => una.mesDeSeguridadSocial.startsWith(mes))) {
    if (planilla.estado === 'calculada') continue;
    total += cuotasDe(await recibosDe(finca.actores.oficina, planilla.id));
  }
  return total;
}

/** El IGSS de noviembre se paga en diciembre; el de diciembre, solo si ya es su día de enero. */
export function fechasDeCuotas(plan: PlanDeLaFinca): { mes: string; fecha: string }[] {
  const meses = [...new Set(plan.calendario.semanasDePlanilla.map(({ desde }) => sumarDias(desde, 6).slice(0, 7)))];
  return meses
    .map((mes) => ({ mes, fecha: habil(`${sumarDias(`${mes}-28`, 4).slice(0, 7)}-19`, FIESTAS_DE_LA_FINCA) }))
    .filter(({ fecha }) => fecha <= plan.dia);
}

const cuotas = (plan: PlanDeLaFinca): HechoDeDemo<Finca>[] =>
  fechasDeCuotas(plan).map(({ mes, fecha }) => ({
    fecha,
    hacer: async (finca) => {
      const monto = await cuotasDelMes(finca, mes);
      await pagarConNota(finca, { fecha, monto, concepto: 'cuotas', referencia: `IGSS de ${mes}` });
    },
  }));

export const hechosDeLasPlanillas = (plan: PlanDeLaFinca): HechoDeDemo<Finca>[] => [
  ...plan.calendario.semanasDePlanilla.map((semana, i) => hechoDe(plan, semana, i)),
  ...cuotas(plan),
];
