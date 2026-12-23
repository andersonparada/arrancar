/**
 * CU-9d, caso 19 en el costeo: una fecha entre el inicio nuevo de la empresa y la anulación de un cargo anterior a él
 * no absorbe ese cargo (`ConsultasParaCostearDrizzle.aLaFecha`).
 */
import { expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { crearRubro, rutaDeSaldo } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  armarEscenarioDeCostos,
  cicloNuevo,
  CORTE_CON_COSTOS as CORTE,
} from './soporte/escenario-de-costos-con-saldo.js';
import {
  anular,
  cambiarFecha,
  prepararLabores,
  registrarLabor,
} from './soporte/escenario-de-fecha-de-inicio-de-cultivos.js';

const entorno = usarEntornoApi();

it('una pérdida entre el inicio nuevo y la anulación se costea sin el cargo anterior al inicio', async () => {
  const s = await armarEscenarioDeCostos(entorno, 'costeoalafecha');
  const propietario = propietarioDe(s.e);
  const rubroId = await crearRubro(s.e.siembras);
  const tipoDeLaborId = await prepararLabores(entorno, s, rubroId);
  const cicloId = await cicloNuevo(s);
  const saldo = { fechaDeCorte: CORTE, renglones: [{ rubroId, monto: '25000.00' }] };
  expect((await propietario.post(rutaDeSaldo(cicloId), saldo)).estado).toBe(200);
  const anterior = await registrarLabor(s, { cicloId, tipoDeLaborId });
  await anular(s, `/api/cultivos/labores/${anterior.cuerpo.id}`);
  expect((await cambiarFecha(s, '2026-08-01')).estado).toBe(200);
  // Un cargo posterior a la pérdida: sin él, el tope de lo que hoy queda en proceso taparía el error.
  expect((await registrarLabor(s, { cicloId, tipoDeLaborId, fecha: '2026-10-01' })).estado).toBe(201);
  const parcelaId = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.parcelas[0].parcelaId;

  const perdida = await propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', porcentaje: '100', soporte: 'acta_notarial' },
    parcelas: [{ parcelaId, superficieM2: '1000' }],
  });

  expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
  expect(perdida.cuerpo.monto).toBe('25000.00');
});
