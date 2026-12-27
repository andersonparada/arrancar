/** PL-EMB-2c: al aprobar la planilla que lleva una devolución de más se vuelve a mirar la orden. */
import { expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { crearPlanillaDeLaSemana, semanaDeHoy } from './planilla-planillas.soporte.js';
import {
  aprobar,
  calcular,
  codigoDe,
  prepararEmbargoRetenido,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 49-2026', motivo: 'El oficio siempre dijo sesenta' };

/** Autoriza la única solicitud pendiente, sobre lo que vio quien autoriza. */
async function autorizar(base: EmbargoRetenido) {
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  const [{ id }] = bandeja.cuerpo as [{ id: string }];
  const vista = await base.autorizador.get(`${BANDEJA}/${id}`);
  const resuelta = await base.autorizador.post(`${BANDEJA}/${id}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
    huellaDeLoRevisado: vista.cuerpo.loRevisado?.huellaDeLoRevisado,
  });
  expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
}

it('con una resolución posterior que manda entregar al acreedor, la planilla no se aprueba', async () => {
  const base = await prepararEmbargoRetenido(entorno, 'Aprobar de mas', { montoTotal: '5000.00' });
  await base.configurar('planilla.descuentos.forma_de_reintegro', 'en_planilla');
  const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}`;
  const corregida = { forma: 'cuota', cuota: '60.00', montoTotal: '5000.00', ...RESPALDO };
  expect((await base.cuenta.propietario.put(`${ruta}/lo-que-pide`, corregida)).estado).toBe(200);
  await autorizar(base);
  const pedida = await base.cuenta.propietario.post(`${ruta}/devoluciones`, {
    causa: 'sobre_lo_ordenado',
    ...RESPALDO,
  });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  await autorizar(base);
  const planillaId = (await crearPlanillaDeLaSemana(base.cuenta, base.escenario, semanaDeHoy())).id;
  const registrada = await base.cuenta.propietario.post(`${ruta}/reintegros`, {
    monto: '40.00',
    motivo: RESPALDO.motivo,
  });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  expect((await calcular(base, planillaId)).estado).toBe(200);

  await registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
    destinoDeLoRetenido: 'entregar_al_acreedor',
  });
  await calcular(base, planillaId);

  expect(codigoDe(await aprobar(base, planillaId))).toBe('planilla_con_descuentos_por_revisar');
});
