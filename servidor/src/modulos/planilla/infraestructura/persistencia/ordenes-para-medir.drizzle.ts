import { inArray, getTableColumns, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { fechasPosibles } from '../../dominio/calculo/dudas-de-la-orden.js';
import type { OrdenParaMedir } from '../../dominio/calculo/orden-para-medir.js';
import { antecesorasPorOrden } from './cadenas-para-medir.drizzle.js';
import { PlanillaFueraDeAlcance } from '../../dominio/errores-de-planilla.js';
import { sumasDeAbonosPorDescuento } from './abonos-de-descuentos.drizzle.js';
import { aDescuentoDeCalculo, descontadoDe, registradoEn, type Fila } from './descuento-de-calculo.mapeador.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

/** Lo que la base dice de cada orden: las columnas de `cambio` van con sus nombres de la base. */
type Duda = {
  descuento_id: string;
  trabajador_id: string;
  lugar_sin_confirmar: boolean;
  lo_que_pediria: Record<string, unknown> | null;
  recepcion_propuesta: Record<string, unknown> | null;
  atrasos_propuestos: Record<string, unknown> | null;
  registrada_el: string | null;
  sin_efecto_desde: string | null;
};

const enCamello = (columna: string): string =>
  columna.replace(/_([a-z0-9])/g, (_, letra: string) => letra.toUpperCase());

/** La orden como quedaría con lo pedido; el dinero puede venir como número y la fila lo tiene como texto. */
function conElCambio(fila: Fila, cambio: Record<string, unknown>): Fila {
  const campos = Object.entries(cambio).map(([columna, valor]) => [
    enCamello(columna),
    typeof valor === 'number' ? String(valor) : valor,
  ]);
  return { ...fila, ...(Object.fromEntries(campos) as Partial<Fila>) };
}

/** La fecha que pide una solicitud, si la pide; puede pedir que quede sin ella. */
const propuesta = (cambio: Record<string, unknown> | null, columna: string): (string | null)[] =>
  cambio !== null && columna in cambio ? [cambio[columna] as string | null] : [];

/** La recepción de hoy, la pedida y, en un alta sin confirmar, el día en que se registró; por los atrasos de hoy y los pedidos. */
const otrasFechasDe = (fila: Fila, duda: Duda) =>
  fechasPosibles(
    [
      fila.fechaDeNotificacion,
      ...propuesta(duda.recepcion_propuesta, 'fecha_de_notificacion'),
      ...(duda.registrada_el === null ? [] : [duda.registrada_el]),
    ],
    [fila.alimentosAtrasadosDesde, ...propuesta(duda.atrasos_propuestos, 'alimentos_atrasados_desde')],
  );

async function dudasDe(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Duda[]> {
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<Duda>(
    sql`select * from planilla.embargos_para_medir(array[${ids}]::uuid[], ${planilla.desde}::date)`,
  );
  return rows;
}

/** Todas las órdenes de una persona siguen a su ficha: si alguna no se ve, no se mide a medias. */
async function filasDe(ids: string[]): Promise<Map<string, Fila>> {
  const filas = await transaccionEnCurso()
    .select({ ...getTableColumns(descuentosProgramados), registradoEn })
    .from(descuentosProgramados)
    .where(inArray(descuentosProgramados.id, ids));
  if (filas.length !== ids.length) throw new PlanillaFueraDeAlcance();
  return new Map(filas.map((fila) => [fila.id, fila]));
}

function paraMedir(
  { duda, fila, planilla }: { duda: Duda; fila: Fila; planilla: PlanillaParaLeer },
  sumas: Parameters<typeof aDescuentoDeCalculo>[2],
): Omit<OrdenParaMedir, 'antecesoras'> {
  const version = (otra: Fila | null) => (otra === null ? null : aDescuentoDeCalculo(otra, planilla, sumas));
  return {
    descuento: aDescuentoDeCalculo(fila, planilla, sumas),
    pediria: version(duda.lo_que_pediria === null ? null : conElCambio(fila, duda.lo_que_pediria)),
    sinLugar: duda.lugar_sin_confirmar,
    otrasFechas: otrasFechasDe(fila, duda),
    sinEfectoDesde: duda.sin_efecto_desde,
  };
}

/**
 * Las órdenes de embargo de esas personas que cuentan en el período de la planilla, cada una con lo que no ha confirmado
 * otra persona (`planilla.embargos_para_medir`) y con su saldo, para medir lo que está en disputa (§43.5).
 * @throws PlanillaFueraDeAlcance
 */
export async function ordenesParaMedir(
  planilla: PlanillaParaLeer,
  trabajadorIds: string[],
): Promise<Map<string, OrdenParaMedir[]>> {
  const resultado = new Map<string, OrdenParaMedir[]>(trabajadorIds.map((id) => [id, []]));
  if (trabajadorIds.length === 0) return resultado;
  const dudas = await dudasDe(planilla, trabajadorIds);
  if (dudas.length === 0) return resultado;
  const filas = await filasDe(dudas.map((duda) => duda.descuento_id));
  const descontado = await descontadoDe(planilla, trabajadorIds);
  const abonos = await sumasDeAbonosPorDescuento([...filas.keys()]);
  const antecesoras = await antecesorasPorOrden([...filas.values()]);
  for (const duda of dudas) {
    const fila = filas.get(duda.descuento_id)!;
    const sumas = { descontado: descontado.get(fila.id), abonos: abonos.get(fila.id), delVale: undefined };
    const orden = paraMedir({ duda, fila, planilla }, sumas);
    resultado.get(duda.trabajador_id)?.push({ ...orden, antecesoras: antecesoras.get(fila.id) ?? [] });
  }
  return resultado;
}
