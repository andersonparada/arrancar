/**
 * CU-CT-d: una aplicación y una cosecha anteriores al inicio contable, anuladas con la apertura ya armada. La
 * anulación lleva ahora la fecha del documento, que la apertura recogió.
 */
import { beforeAll, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { darPorArmadaLaApertura } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarProduccionContable>>;

beforeAll(async () => {
  e = await armarProduccionContable(entorno, 'anterioralinicio');
  await comoPropietario(
    `update contabilidad.inicios set fecha = '2026-10-01', caso = 'posterior' where empresa_id = $1`,
    [e.e.cuenta.empresaId],
  );
});

const fechasDelOrigen = async (documentoId: string) =>
  (
    await comoPropietario<{ fecha: string }>(
      `select fecha::text from contabilidad.partidas
        where empresa_id = $1 and origen_documento_id = $2 and estado = 'contabilizada'`,
      [e.e.cuenta.empresaId, documentoId],
    )
  ).map(({ fecha }) => fecha);

it('la aplicación se revierte en la fecha de inicio y la cosecha queda por revisar', async () => {
  const cicloId = await e.nuevoCiclo();
  const aplicacionId = await e.aplicar(cicloId);
  const cosecha = await e.propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-15', bodegaId: e.bodegaId },
    renglones: [{ articuloId: e.maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  await darPorArmadaLaApertura(e.e.cuenta);

  await e.anular(`/api/cultivos/cosechas/${cosecha.cuerpo.id}`);
  await e.anular(`/api/cultivos/aplicaciones/${aplicacionId}`);

  expect(await e.hechosDe('cultivos.aplicacion_anulada')).toEqual([{ estado: 'contabilizado', error_codigo: null }]);
  expect(await fechasDelOrigen(aplicacionId)).toEqual(['2026-10-01']);
  expect(await e.hechosDe('cultivos.cosecha_anulada')).toEqual([
    { estado: 'con_error', error_codigo: 'anulacion_de_lo_recogido_por_revisar' },
  ]);
  expect(await fechasDelOrigen(cosecha.cuerpo.id as string)).toEqual([]);
});
