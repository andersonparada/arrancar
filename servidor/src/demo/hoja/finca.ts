/** La hoja de la finca: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA, OFICINA_DE_LA_FINCA } from '../finca/datos.js';
import { planDeLaFinca, type PlanDeLaFinca } from '../finca/plan.js';
import * as leer from './finca-cifras.js';
import { lineasDeLaCuadrilla, propuestaDeLaCuadrilla, quedanEn, type Propuesta } from './cuadrilla.js';
import { fechaCorta, quetzales } from './formato.js';
import { usuariosDe, type Minuto, type SeccionDeLaHoja } from './seccion.js';
import { subidaDeT1 } from './subida-de-t1.js';

interface Cifras {
  m1: leer.GananciaDeM1;
  t1: leer.CostoDeT1;
  nomina: leer.Nomina;
  dinero: leer.Dinero;
  cuadrilla: Propuesta;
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
      abrir: `El día de la cuadrilla (en el celular): se anota hoy, ${fechaCorta(plan.dia)}`,
      cifras: lineasDeLaCuadrilla(cifras.cuadrilla),
    },
    { minutos: '6–9', usuario: DUENA_DE_LA_FINCA, abrir: 'Planillas: recibo y aprobar', cifras: [semana] },
  ];
}

/** T-1 sube al guardar el día en vivo (minutos 1 a 6): se dan las dos cifras. */
function cifrasDeT1({ t1, cuadrilla }: Cifras): string[] {
  const subida = subidaDeT1(quedanEn(cuadrilla, 'T-1'));
  const despues = (antes: number | null) => quetzales(antes === null ? null : antes + subida);
  return [
    `Registrado ${quetzales(t1.registrado)}`,
    `Al guardar el día, el estimado y el total suben ${quetzales(subida)}`,
    `Estimado de la cuadrilla, antes de guardarlo ${quetzales(t1.estimado)}; después ${despues(t1.estimado)}`,
    `Total, antes ${quetzales(t1.total)}; después ${despues(t1.total)}`,
  ];
}

function minutosDeSiembras(cifras: Cifras): Minuto[] {
  const { m1, dinero } = cifras;
  const porQuintal = (total: number) => quetzales(Math.round(total / m1.quintales));
  return [
    {
      ...{ minutos: '9–13', usuario: DUENA_DE_LA_FINCA, abrir: 'Ciclos, M-1, «Ver rentabilidad»' },
      cifras: [
        `Costó ${quetzales(m1.costo)}, ${porQuintal(m1.costo)} el quintal`,
        `Vendió ${m1.quintales} quintales en ${quetzales(m1.venta)}, a ${porQuintal(m1.venta)} cada uno`,
        `Ganancia ${quetzales(m1.ganancia)}, antes del 5 % del IVA`,
        `De esa venta todavía le deben ${quetzales(dinero.porCobrar)}`,
      ],
    },
    {
      ...{ minutos: '13–14', usuario: DUENA_DE_LA_FINCA, abrir: 'Ciclos, T-1' },
      cifras: cifrasDeT1(cifras),
    },
  ];
}

function minutosDeDinero({ dinero }: Cifras, plan: PlanDeLaFinca): Minuto[] {
  const { cajas, monto } = dinero.ventaEnVivo;
  return [
    {
      ...{ minutos: '14–17', usuario: OFICINA_DE_LA_FINCA },
      abrir: `Campo, Cosecha (primero: ${cajas} cajas en P-1, «Conteo»), venta de contado a un coyote y Por cobrar`,
      cifras: [`${cajas} cajas: ${quetzales(monto)}`, `Saldo por cobrar ${quetzales(dinero.porCobrar)}`],
    },
    {
      ...{
        minutos: '17–18',
        usuario: DUENA_DE_LA_FINCA,
        abrir: 'Bancos; después Cuentas por pagar, Reportes, «Saldos por proveedor»',
      },
      cifras: [
        `Dinero guardado ${quetzales(dinero.guardado)}; después de la venta en vivo, ${quetzales(dinero.guardado + monto)}`,
        `Banco al ${fechaCorta(plan.dia)}: ${quetzales(dinero.banco)} (la venta en vivo no lo mueve)`,
        `Saldos por proveedor: Por pagar ${quetzales(dinero.porPagar)}`,
      ],
    },
  ];
}

async function cifrasDe(duena: ClienteDeDemo, caporal: ClienteDeDemo, plan: PlanDeLaFinca): Promise<Cifras> {
  return {
    m1: await leer.gananciaDeM1(duena, plan),
    t1: await leer.costoDeT1(duena),
    nomina: await leer.nominaDeLaFinca(duena, plan.dia),
    dinero: await leer.dineroDeLaFinca(duena, plan),
    cuadrilla: await propuestaDeLaCuadrilla({ caporal, duena }, plan.dia),
  };
}

/** Lo que conviene tener a mano si preguntan. */
function aMano({ jornal, semanaConAsueto }: leer.Nomina): string[] {
  return [
    `Jornal de la finca: ${quetzales(jornal)} al día.`,
    ...(semanaConAsueto
      ? [`El asueto pagado se ve en la planilla de la semana del ${fechaCorta(semanaConAsueto)}.`]
      : []),
    'Al guardar la cosecha avisa que P-1 no tiene producción esperada y que el costo sale del acumulado: es lo esperado.',
    'No se abre la rentabilidad sin filtro. Si preguntan por la papaya: «La papaya ya carga el costo de formarla y sigue cosechando; su resultado se ve al cerrar».',
    'Si preguntan por el SAT-2237: «Es para el régimen general; el menú trae todos los formularios». El SAT-2046 sí es el de la finca.',
  ];
}

export async function seccionDeLaFinca(
  duena: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
  sesiones: SesionesDeDemo,
): Promise<SeccionDeLaHoja> {
  const plan = planDeLaFinca(calendario);
  const cifras = await cifrasDe(duena, await sesiones.de(CAPORAL_DE_LA_FINCA), plan);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === DUENA_DE_LA_FINCA)!;
  return {
    titulo: 'Finca (18 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: [...minutosDeCampo(cifras, plan), ...minutosDeSiembras(cifras), ...minutosDeDinero(cifras, plan)],
    aMano: aMano(cifras.nomina),
  };
}
