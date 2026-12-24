/** El aguinaldo de A: una complementaria de noviembre, pagada antes del 15 de diciembre. */
import { crear, q } from '../comunes.js';
import { DIA_LIMITE_DEL_AGUINALDO, DIAS_DEL_ANIO, SUELDOS_DE_A } from './datos.js';
import type { Libros } from './empresa.js';
import { habilDesde, mesSiguiente, type PlanDeLaOficina } from './plan.js';
import { aprobarYPagar, RUTA_DE_PLANILLAS, type Personal } from './planilla.js';

const MILISEGUNDOS_DEL_DIA = 86_400_000;

export interface Aguinaldo {
  /** El mes de la planilla original (noviembre). */
  mes: string;
  fecha: string;
  /** Por persona, en centavos: sueldo × días desde que entró hasta el 30 de noviembre, entre 365. */
  montos: number[];
}

/** `null` si la empresa no llegó a noviembre o todavía no es su día de pago. */
export function aguinaldoDe({ meses, fechaDeInicio, dia }: PlanDeLaOficina): Aguinaldo | null {
  const noviembre = meses.find(({ mes }) => mes.endsWith('-11'));
  if (!noviembre) return null;
  const fecha = habilDesde(mesSiguiente(noviembre.mes), DIA_LIMITE_DEL_AGUINALDO);
  if (fecha > dia) return null;
  const dias = (Date.parse(noviembre.hasta) - Date.parse(fechaDeInicio)) / MILISEGUNDOS_DEL_DIA + 1;
  const montos = SUELDOS_DE_A.map((sueldo) => Math.round((sueldo * dias) / DIAS_DEL_ANIO));
  return { mes: noviembre.mes, fecha, montos };
}

interface Carga {
  personal: Personal;
  originalId: string;
  aguinaldo: Aguinaldo;
}

export async function pagarAguinaldo(libros: Libros, { personal, originalId, aguinaldo }: Carga): Promise<void> {
  const { registra } = libros;
  const { mes, fecha, montos } = aguinaldo;
  const id = await crear(registra, `${RUTA_DE_PLANILLAS}/${originalId}/complementaria`, { fechaDePago: fecha });
  const conceptos = await libros.contadora.get<{ id: string; codigo: string }[]>('/api/planilla/conceptos');
  const conceptoId = conceptos.find(({ codigo }) => codigo === 'AGUINALDO')!.id;
  const periodoDePrestacion = `${Number(mes.slice(0, 4)) - 1}-12-01`;
  const novedades = personal.trabajadores.map((trabajadorId, i) => ({
    ...{ trabajadorId, fecha: `${mes}-30`, clase: 'monto', conceptoId },
    ...{ monto: q(montos[i]!), periodoDePrestacion },
  }));
  await registra.post(`${RUTA_DE_PLANILLAS}/${id}/novedades`, { novedades });
  await registra.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  await aprobarYPagar(libros, id, fecha);
}
