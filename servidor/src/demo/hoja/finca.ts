/** La hoja de la finca: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA, OFICINA_DE_LA_FINCA } from '../finca/datos.js';
import { diasDeCuadrilla } from '../finca/dias.js';
import { planDeLaFinca, type PlanDeLaFinca } from '../finca/plan.js';
import * as leer from './finca-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { usuariosDe, type Minuto, type SeccionDeLaHoja } from './seccion.js';

interface Cifras {
  m1: leer.GananciaDeM1;
  t1: leer.CostoDeT1;
  nomina: leer.Nomina;
  dinero: leer.Dinero;
}

/** Cuántos van a cada labor el día de un corte, como se anotó la vez anterior. */
function cuadrillaDeUnCorte(plan: PlanDeLaFinca): string {
  const conCorte = diasDeCuadrilla(plan).filter(({ tarjetas }) => tarjetas.some(({ lote }) => lote === 'P-1'));
  const tarjetas = conCorte.at(-1)?.tarjetas ?? [];
  return tarjetas.map(({ labor, lote, personas }) => `${personas.length} en ${labor} (${lote})`).join(', ');
}

function minutosDeCampo(cifras: Cifras, plan: PlanDeLaFinca): Minuto[] {
  const { nomina } = cifras;
  const semana = nomina.semana
    ? `Semana del ${fechaCorta(nomina.semana.desde)} al ${fechaCorta(nomina.semana.hasta)}, sin aprobar: ${quetzales(nomina.semana.neto)} a pagar`
    : 'No hay ninguna semana sin aprobar';
  return [
    { minutos: '0–1', usuario: DUENA_DE_LA_FINCA, abrir: 'Inicio' },
    {
      ...{ minutos: '1–6', usuario: CAPORAL_DE_LA_FINCA },
      abrir: `El día de la cuadrilla (en el celular): se anota hoy, ${fechaCorta(plan.dia)}. El último día de corte: ${cuadrillaDeUnCorte(plan)}`,
      cifras: [`${nomina.jornaleros} personas propuestas`],
    },
    { minutos: '6–9', usuario: DUENA_DE_LA_FINCA, abrir: 'Planillas: recibo y aprobar', cifras: [semana] },
  ];
}

function minutosDeSiembras({ m1, t1, dinero }: Cifras): Minuto[] {
  const porQuintal = (total: number) => quetzales(Math.round(total / m1.quintales));
  return [
    {
      ...{ minutos: '9–13', usuario: DUENA_DE_LA_FINCA, abrir: 'Ciclos, M-1, Rentabilidad' },
      cifras: [
        `${m1.quintales} qq; costo ${quetzales(m1.costo)}, ${porQuintal(m1.costo)} el quintal`,
        `Venta ${quetzales(m1.venta)}, ${porQuintal(m1.venta)} el quintal`,
        `Ganancia ${quetzales(m1.ganancia)}, antes del 5 % del IVA`,
        `De esa venta todavía le deben ${quetzales(dinero.porCobrar)}`,
      ],
    },
    {
      ...{ minutos: '13–14', usuario: DUENA_DE_LA_FINCA, abrir: 'Ciclos, T-1' },
      cifras: [
        `Registrado ${quetzales(t1.registrado)}`,
        `Estimado de la cuadrilla ${quetzales(t1.estimado)}`,
        `Total ${quetzales(t1.total)}`,
      ],
    },
  ];
}

function minutosDeDinero({ dinero }: Cifras, plan: PlanDeLaFinca): Minuto[] {
  const { cajas, monto } = dinero.ventaEnVivo;
  return [
    {
      ...{ minutos: '14–17', usuario: OFICINA_DE_LA_FINCA },
      abrir: `Campo, Cosecha (primero: ${cajas} cajas en P-1), venta de contado a un coyote y Por cobrar`,
      cifras: [`${cajas} cajas: ${quetzales(monto)}`, `Saldo por cobrar ${quetzales(dinero.porCobrar)}`],
    },
    {
      ...{ minutos: '17–18', usuario: DUENA_DE_LA_FINCA, abrir: 'Bancos y Por pagar' },
      cifras: [
        `Dinero guardado ${quetzales(dinero.guardado)}; después de la venta en vivo, ${quetzales(dinero.guardado + monto)}`,
        `Banco al ${fechaCorta(plan.dia)}: ${quetzales(dinero.banco)} (la venta en vivo no lo mueve)`,
        `Por pagar ${quetzales(dinero.porPagar)}`,
      ],
    },
  ];
}

async function cifrasDe(duena: ClienteDeDemo, plan: PlanDeLaFinca): Promise<Cifras> {
  return {
    m1: await leer.gananciaDeM1(duena, plan),
    t1: await leer.costoDeT1(duena),
    nomina: await leer.nominaDeLaFinca(duena),
    dinero: await leer.dineroDeLaFinca(duena, plan),
  };
}

export async function seccionDeLaFinca(duena: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<SeccionDeLaHoja> {
  const plan = planDeLaFinca(calendario);
  const cifras = await cifrasDe(duena, plan);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === DUENA_DE_LA_FINCA)!;
  const { jornal, semanaConAsueto } = cifras.nomina;
  return {
    titulo: 'Finca (18 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: [...minutosDeCampo(cifras, plan), ...minutosDeSiembras(cifras), ...minutosDeDinero(cifras, plan)],
    aMano: [
      `Jornal de la finca: ${quetzales(jornal)} al día.`,
      ...(semanaConAsueto
        ? [`El asueto pagado se ve en la planilla de la semana del ${fechaCorta(semanaConAsueto)}.`]
        : []),
    ],
  };
}
