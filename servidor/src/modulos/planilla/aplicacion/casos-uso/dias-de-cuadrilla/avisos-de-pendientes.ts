import * as pendientes from '../../../dominio/dias-de-cuadrilla/pendientes-del-dia.js';
import { conSueldo, type RenglonDeLaPersona } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { AvisoDelDia } from '../../dto/dia-de-cuadrilla.dto.js';

const nombreDe = ({ deLaForma }: RenglonDeLaPersona) =>
  deLaForma.unidad ? `${deLaForma.labor} por ${deLaForma.unidad}` : deLaForma.labor;

const enLista = (nombres: string[]) =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

/** Cada renglón con la persona que lo tiene. */
const renglonesDe = (planes: PlanDeLaPersona[]) =>
  planes.flatMap(({ persona }) => persona.renglones.map((renglon) => ({ persona, renglon })));

/** El precio que falta: uno por labor cuando falta el de la finca, y por persona cuando falta su jornal. */
function dePrecios(planes: PlanDeLaPersona[]): AvisoDelDia[] {
  const mensajes = renglonesDe(planes).flatMap(({ persona, renglon }) => {
    const falta = pendientes.precioQueFalta(persona, renglon);
    if (falta === 'sin_precio') {
      return [[falta, `Falta el precio de ${nombreDe(renglon)}. Quedó anotado; avise a la oficina.`]];
    }
    const deJornal = `${persona.nombre} no tiene jornal para ${nombreDe(renglon)}. Quedó anotado; avise a la oficina.`;
    return falta ? [[falta, deJornal]] : [];
  });
  return [...new Map(mensajes.map(([codigo, mensaje]) => [mensaje!, codigo!]))].map(([mensaje, codigo]) => ({
    codigo,
    mensaje,
  }));
}

function deCantidades(planes: PlanDeLaPersona[]): AvisoDelDia[] {
  const porLabor = new Map<string, { labor: string; unidad: string | null; personas: number }>();
  for (const { persona, renglon } of renglonesDe(planes)) {
    if (!pendientes.faltaLaCantidad(persona, renglon)) continue;
    const { id, labor, unidad } = renglon.deLaForma;
    const actual = porLabor.get(id) ?? { labor, unidad, personas: 0 };
    porLabor.set(id, { ...actual, personas: actual.personas + 1 });
  }
  return [...porLabor.values()].map(({ labor, unidad, personas }) => ({
    codigo: 'sin_cantidad',
    mensaje: `Falta la cantidad (${unidad}) de ${personas} persona(s) en ${labor}.`,
  }));
}

/** Los presentes a quienes les quedó parte del día sin labor: con jornal la cobran; a destajo, queda pendiente. */
function deLabores(planes: PlanDeLaPersona[]): AvisoDelDia[] {
  const sinLabor = planes.flatMap((plan) => {
    const { persona, partes, revisiones } = plan;
    const enDescanso = revisiones.some(({ causa }) => causa === 'descanso_o_asueto');
    if (!partes || enDescanso || conSueldo(persona) || pendientes.parteSinLabor({ persona, partes }) <= 0) return [];
    return [{ nombre: persona.nombre, sinPago: pendientes.quedaSinPagoPorFaltaDeLabor({ persona, partes }) }];
  });
  const conPago = sinLabor.filter(({ sinPago }) => !sinPago).map(({ nombre }) => nombre);
  const aDestajo = sinLabor
    .filter(({ sinPago }) => sinPago)
    .map(({ nombre }) => ({
      codigo: 'sin_labor_a_destajo',
      mensaje: `${nombre} cobra por tarea y le falta labor. Póngale su labor o avise a la oficina.`,
    }));
  if (conPago.length === 0) return aDestajo;
  const verbo = conPago.length === 1 ? 'quedó' : 'quedaron';
  return [...aDestajo, { codigo: 'sin_labor', mensaje: `${enLista(conPago)} ${verbo} sin labor.` }];
}

function deRevisiones(planes: PlanDeLaPersona[]): AvisoDelDia[] {
  const enDescanso = planes.some((p) => p.revisiones.some(({ causa }) => causa === 'descanso_o_asueto'));
  const descanso = {
    codigo: 'descanso_o_asueto',
    mensaje: 'Es día de descanso o asueto: se paga con recargo. Quedó anotado y lo revisa la oficina.',
  };
  const horas = planes
    .filter((p) => p.revisiones.some(({ causa }) => causa !== 'descanso_o_asueto'))
    .map(({ persona }) => ({
      codigo: 'horas_por_revisar',
      mensaje: `Las horas extra de ${persona.nombre} quedaron anotadas. La oficina las revisa antes de pagarlas.`,
    }));
  const peligrosas = planes
    .filter((p) => p.extrasPeligrosasSinRevision)
    .map(({ persona }) => ({
      codigo: 'extra_en_labor_peligrosa',
      mensaje: `${persona.nombre} trabajó horas extra en una labor peligrosa en descanso o asueto y la ley no las permite (Código de Trabajo, arts. 122 y 124). A destajo no se pagan aparte: avise a la oficina.`,
    }));
  return [...(enDescanso ? [descanso] : []), ...horas, ...peligrosas];
}

/** Lo que quedó esperando a alguien: se guardó, y se dice qué falta (§1.2 y §9.3). */
export const avisosDePendientes = (planes: PlanDeLaPersona[]): AvisoDelDia[] => [
  ...dePrecios(planes),
  ...deCantidades(planes),
  ...deLabores(planes),
  ...deRevisiones(planes),
];
