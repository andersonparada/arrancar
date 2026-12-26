import { complementosDelDia, type ReglasDelComplemento } from '../calculo/complementos-de-la-fecha.js';
import { centavosDeTexto, deCentavosEnteros } from '../calculo/dinero.js';
import type { CondicionDeCalculo } from '../calculo/entrada.js';
import { CERO, aEntero, fraccion, menor, por, sumaDe, sumar, type Fraccion } from '../calculo/fraccion.js';
import { proporcionDeLaJornada } from '../calculo/jornada-parcial.js';
import { baseDeLaHoraExtra } from '../calculo/piso-de-la-hora-extra.js';
import { salarioDiario, salarioHora } from '../calculo/tarifas.js';
import { SIN_COMPLEMENTOS } from '../calculo/ya-pagado.js';
import { comoDiaEntero, esHorarioNormal } from './horario-normal.js';
import type { NovedadDelPlan } from './novedades-de-la-persona.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import { esperaUnDato, parteSinLabor } from './pendientes-del-dia.js';
import type { PlanDeLaPersona } from './plan-del-dia.js';
import { conJornal, conSueldo, type PersonaPartida } from './persona-del-dia.js';
import { repartirTotal } from './reparto-de-total.js';

/** Para estimar, el mes del sueldo son 30 días (PL-DIA §7.4). */
const CONVENCION = { comercial: true, divisorMensual: 30 };

/** Lo que se sabe de la persona ese día para ponerle cifras a lo anotado. */
export interface TarifasDeLaPersona {
  condicion: CondicionDeCalculo;
  /** El valor de su concepto por día, en quetzales; nulo si el jornal sale del salario. */
  valorDelConceptoPorDia: string | null;
  /** Centavos por día de jornada completa; nulo si no se sabe. */
  minimoDiario: number | null;
  /** Uno más el recargo de la hora extra. */
  recargo: Fraccion;
  reglas: ReglasDelComplemento;
}

/** Los dos estimados de un renglón, en centavos; nulos si todavía no se puede saber. */
export interface EstimadoDelRenglon {
  importe: number | null;
  complemento: number | null;
}

/** Lo que gana cada renglón, sin redondear, y lo del día que ninguna tarjeta cubre. */
interface Ganado {
  ordinario: Fraccion[];
  extra: Fraccion[];
  sinLabor: Fraccion;
}

const deParte = (parte: number) => fraccion(parte, DIA_ENTERO);

function jornalDe({ valorDelConceptoPorDia, condicion }: TarifasDeLaPersona): Fraccion {
  if (valorDelConceptoPorDia !== null) return centavosDeTexto(valorDelConceptoPorDia);
  return salarioDiario(condicion, CONVENCION) ?? CERO;
}

const horaDe = (novedad: NovedadDelPlan, { condicion }: TarifasDeLaPersona): Fraccion =>
  novedad.precio === null ? (salarioHora(condicion, CONVENCION) ?? CERO) : centavosDeTexto(novedad.precio);

function extraDe(novedad: NovedadDelPlan, tarifas: TarifasDeLaPersona): Fraccion {
  const { condicion, minimoDiario, recargo } = tarifas;
  const base = baseDeLaHoraExtra(novedad.precio, { condicion, minimoDiario, convencion: CONVENCION });
  const bruto = por(base?.centavos ?? CERO, fraccion(novedad.cantidad, 100));
  return por(bruto, recargo);
}

/** La extra escrita aparte va a la tarjeta de mayor parte; si empatan, a la primera (§6.3). */
const mayorParte = (partes: number[]): number => partes.indexOf(Math.max(...partes));

interface Anotada {
  plan: PlanDeLaPersona;
  novedad: NovedadDelPlan;
  posicion: number;
}

const sumarEn = (lista: Fraccion[], i: number, monto: Fraccion) => (lista[i] = sumar(lista[i]!, monto));

function sumarLaExtra(ganado: Ganado, { plan, novedad }: Anotada, tarifas: TarifasDeLaPersona): void {
  const partes = plan.partes!.partes;
  const i = novedad.renglon ?? (partes.length > 0 ? mayorParte(partes) : null);
  if (i !== null) sumarEn(ganado.extra, i, extraDe(novedad, tarifas));
}

/** Lo que falta para el día de quien trabajó por hora en su sábado normal es de la labor con que nace. */
function sumarLoQueFalta(ganado: Ganado, { novedad }: Anotada, tarifas: TarifasDeLaPersona): void {
  const tarifa = novedad.precio === null ? jornalDe(tarifas) : centavosDeTexto(novedad.precio);
  sumarEn(ganado.ordinario, novedad.renglon!, por(tarifa, deParte(novedad.cantidad)));
}

/** La novedad por día la comparten las tarjetas del mismo precio: a cada una, su parte. */
function sumarLosDias(ganado: Ganado, { plan, novedad, posicion }: Anotada, tarifas: TarifasDeLaPersona): void {
  const tarifa = novedad.precio === null ? jornalDe(tarifas) : centavosDeTexto(novedad.precio);
  plan.pagaA.forEach((paga, i) => {
    if (paga === posicion) sumarEn(ganado.ordinario, i, por(tarifa, deParte(plan.partes!.partes[i]!)));
  });
}

function sumarNovedad(ganado: Ganado, anotada: Anotada, tarifas: TarifasDeLaPersona): void {
  const { clase, renglon, cantidad, precio } = anotada.novedad;
  if (clase === 'horas') return sumarLaExtra(ganado, anotada, tarifas);
  // Sin renglón es el rato sin labor, que se cuenta aparte por su parte del día.
  if (renglon === null) return;
  if (clase === 'dias') {
    const deLasTarjetas = anotada.plan.pagaA.includes(anotada.posicion);
    return (deLasTarjetas ? sumarLosDias : sumarLoQueFalta)(ganado, anotada, tarifas);
  }
  const tarifa = clase === 'unidades' ? centavosDeTexto(precio ?? '0') : horaDe(anotada.novedad, tarifas);
  sumarEn(ganado.ordinario, renglon, por(tarifa, fraccion(cantidad, 100)));
}

/** A quien tiene sueldo, su parte del día en cada tarjeta que no se suma al día: salario entre 30 (§7.4). */
function sumarElSueldo(ganado: Ganado, { persona, partes }: PersonaPartida, tarifas: TarifasDeLaPersona): void {
  const diario = salarioDiario(tarifas.condicion, CONVENCION) ?? CERO;
  persona.renglones.forEach((r, i) => {
    if (!r.seSumaAlDia) ganado.ordinario[i] = sumar(ganado.ordinario[i]!, por(diario, deParte(partes.partes[i]!)));
  });
}

function ganadoDe(plan: PlanDeLaPersona, tarifas: TarifasDeLaPersona): Ganado {
  const partida = { persona: plan.persona, partes: plan.partes! };
  const cuantos = plan.persona.renglones.length;
  const sinLabor = conJornal(plan.persona) ? por(jornalDe(tarifas), deParte(parteSinLabor(partida))) : CERO;
  const ganado = { ordinario: Array(cuantos).fill(CERO), extra: Array(cuantos).fill(CERO), sinLabor };
  plan.novedades.forEach((novedad, posicion) => sumarNovedad(ganado, { plan, novedad, posicion }, tarifas));
  if (conSueldo(plan.persona)) sumarElSueldo(ganado, partida, tarifas);
  return ganado;
}

/** Lo que falta al día para el mínimo y el jornal (§4.4), solo por lo trabajado: el tiempo perdido no es de la labor. */
function complementoDelDia(plan: PlanDeLaPersona, ganado: Ganado, tarifas: TarifasDeLaPersona): number {
  const { persona, partes } = plan;
  const { condicion, minimoDiario, reglas } = tarifas;
  const total = aEntero(sumaDe([...ganado.ordinario, ganado.sinLabor]));
  const aparte = aEntero(sumaDe(ganado.ordinario.filter((_, i) => persona.renglones[i]!.seSumaAlDia)));
  const trabajada = esHorarioNormal(persona) ? fraccion(1) : menor(fraccion(1), deParte(partes!.trabajada));
  const del = complementosDelDia(
    {
      ganado: total,
      aparte,
      trabajada,
      cuenta: trabajada,
      minimo: minimoDiario === null ? null : por(deCentavosEnteros(minimoDiario), proporcionDeLaJornada(condicion)),
      jornal: conJornal(persona) ? salarioDiario(condicion, CONVENCION) : null,
      conTareasUHoras: persona.renglones.some((r) => r.forma !== 'dia' && !r.seSumaAlDia),
      conLabor: persona.renglones.length > 0,
    },
    reglas,
    SIN_COMPLEMENTOS,
  );
  return del.minimo.debido + del.jornal.debido;
}

/** El complemento va a las labores según lo que faltó en cada una; lo del tiempo sin labor no es de ninguna. */
function repartirComplemento(plan: PlanDeLaPersona, ganado: Ganado, total: number): number[] {
  const { persona, partes } = plan;
  const montos = [...ganado.ordinario, ganado.sinLabor].map(aEntero);
  const suyas = persona.renglones.map((r, i) => (r.seSumaAlDia ? 0 : partes!.partes[i]!));
  const porParte = [...suyas, Math.max(0, parteSinLabor({ persona, partes: partes! }))];
  const referencia = Math.max(0, ...montos.map((monto, i) => (porParte[i] ? (monto * DIA_ENTERO) / porParte[i] : 0)));
  const falta = porParte.map((parte, i) => Math.max(0, Math.round((referencia * parte) / DIA_ENTERO) - montos[i]!));
  const pesos = falta.some((f) => f > 0) ? falta : porParte;
  return repartirTotal(total, pesos).slice(0, persona.renglones.length);
}

/**
 * El pago directo y los complementos de cada renglón, en su orden (§7.4). Nulos mientras el día lo revisa la oficina o al
 * renglón le falta precio, jornal o cantidad. Con algo pendiente en el día no se estima complemento.
 */
export function estimarLosRenglones(anotado: PlanDeLaPersona, tarifas: TarifasDeLaPersona): EstimadoDelRenglon[] {
  const { persona, partes, revisiones } = anotado;
  if (!partes || revisiones.some(({ causa }) => causa === 'descanso_o_asueto')) {
    return persona.renglones.map(() => ({ importe: null, complemento: null }));
  }
  const plan = { ...anotado, ...comoDiaEntero({ persona, partes }) };
  const ganado = ganadoDe(plan, tarifas);
  const esperan = persona.renglones.map((renglon) => esperaUnDato(persona, renglon));
  const completo = !conSueldo(persona) && !esperan.includes(true) && persona.renglones.length > 0;
  const total = completo ? complementoDelDia(plan, ganado, tarifas) : 0;
  const complementos = repartirComplemento(plan, ganado, total);
  return persona.renglones.map((_, i) =>
    esperan[i]
      ? { importe: null, complemento: null }
      : { importe: aEntero(sumar(ganado.ordinario[i]!, ganado.extra[i]!)), complemento: complementos[i]! },
  );
}
