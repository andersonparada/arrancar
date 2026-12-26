/** PL-EMB-2: lo retenido por una orden que una resolución manda pasar a otra. */
import { expect } from 'vitest';
import type { EntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { crearDescuento, embargoDe, RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { aprobarSemana, prepararEmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

/**
 * La primera orden (A) pide más de lo que la ley deja y se lleva todo; la segunda (B), recibida después, pide Q100 y no
 * le queda nada. La línea de A es la de la segunda semana, en la que B ya corrió.
 */
export async function prepararTraslado(entorno: EntornoApi, nombre: string) {
  const base = await prepararEmbargoRetenido(entorno, nombre, { cuota: '100000.00' });
  const otra = await crearDescuento(
    base.cuenta.propietario,
    embargoDe(base.escenario, {
      expediente: '01234-2026-00088',
      fechaDeNotificacion: '2026-02-25',
      cuota: '100.00',
    }),
  );
  const planillaId = await aprobarSemana(base, 1);
  const [linea] = await comoPropietario<{ id: string; monto: string }>(
    `select l.id, l.monto::text as monto from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.descuento_programado_id = $2`,
    [planillaId, base.embargoId],
  );
  return { ...base, destinoId: otra.id, planillaDeLaLineaId: planillaId, linea: linea! };
}

export type Traslado = Awaited<ReturnType<typeof prepararTraslado>>;

/** La resolución, desde la ficha de A: favorece a B y no a A. */
export const registrarTraslado = (base: Traslado) =>
  registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
    tipo: 'sobre_lo_retenido',
    destinoDeLoRetenido: 'entregar_al_acreedor',
    firmeza: null,
    favoreceAEsta: false,
    otrasOrdenes: [{ descuentoId: base.destinoId, favorecida: true }],
  });

export const reasignable = async (base: Traslado) => {
  const respuesta = await base.cuenta.propietario.get(
    `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reasignable?lineaDeReciboId=${base.linea.id}`,
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as Array<{ resolucionId: string; ordenDestinoId: string; maximo: string | null }>;
};

export const pedirTraslado = (base: Traslado, resolucionId: string, monto: string) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/reasignaciones`, {
    resolucionId,
    lineaDeReciboId: base.linea.id,
    ordenDestinoId: base.destinoId,
    monto,
    motivo: 'El juzgado manda pasarlo a la otra orden',
  });

export const retenidoSinEntregar = async (base: Traslado, descuentoId: string) => {
  const [fila] = await comoPropietario<{ monto: string }>(
    `with contexto as (select set_config('app.empresa_id', $2, false))
     select planilla.retenido_sin_entregar($1::uuid)::text as monto from contexto`,
    [descuentoId, base.cuenta.empresaId],
  );
  return fila!.monto;
};
