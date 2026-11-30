/**
 * Una baja que llega antes que su alta (que sigue pendiente porque se registró antes de iniciar la contabilidad) queda con
 * error aunque haya miles de eventos pendientes delante, y el reproceso avanza más allá de los que siguen con error.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, prepararEscenario, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  iniciarContabilidad,
  MODULOS_DE_HECHOS,
  ORIGEN_DE_DOCUMENTOS,
  RUTA_DE_HECHOS,
  RUTA_DE_PARTIDAS,
} from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
const EMISION = haceDias(3);
const SOBRANTES = 2001;
let propietario: Awaited<ReturnType<typeof prepararEscenario>>['cuenta']['propietario'];
let documentoId: string;
let bajaId: string;

const partidasDe = async () =>
  (await propietario.get(`${RUTA_DE_PARTIDAS}?origenModulo=${ORIGEN_DE_DOCUMENTOS}&origenDocumentoId=${documentoId}`))
    .cuerpo.elementos;
const hechoDeLaBaja = async () =>
  (await propietario.get(`${RUTA_DE_HECHOS}?limite=100&estado=con_error`)).cuerpo.elementos.find(
    (h: { nombre: string }) => h.nombre === 'libro-de-compras.documento_anulado',
  );

beforeAll(async () => {
  const escenario = await prepararEscenario(entorno, 'hechosbajaalta', MODULOS_DE_HECHOS);
  propietario = escenario.cuenta.propietario;
  const carga = await propietario.put(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: '2026-01-01',
  });
  expect(carga.estado).toBe(200);
  await consultar(
    `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
     select gen_random_uuid(), $1, $2, 'libro-de-compras.documento_registrado', 99, '{}'::jsonb, now()
     from generate_series(1, $3)`,
    [escenario.cuenta.cuentaId, escenario.cuenta.empresaId, SOBRANTES],
  );
  documentoId = await new DocumentosPorPagarDePrueba(escenario, EMISION).registrar();
  await iniciarContabilidad(escenario);
  const anulada = await propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
    causa: 'error_de_captura',
    motivo: 'Se registró por error',
  });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
});

describe('la baja antes que el alta, con más de 2,000 eventos pendientes delante', () => {
  it('queda con error esperando su alta, no sin partida', async () => {
    const baja = await hechoDeLaBaja();

    expect(baja).toMatchObject({ errorCodigo: 'alta_por_contabilizar' });
    bajaId = baja.eventoId;
  });

  it('reprocesar llega al alta pasando los eventos que siguen con error, y después anula', async () => {
    const reproceso = await propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
    expect(reproceso.cuerpo.contabilizados).toBeGreaterThanOrEqual(2);
    expect((await partidasDe()).map((p: { estado: string }) => p.estado)).toEqual(['anulada']);
    expect((await propietario.get(`${RUTA_DE_HECHOS}?limite=100&estado=contabilizado`)).cuerpo.elementos).toEqual(
      expect.arrayContaining([expect.objectContaining({ eventoId: bajaId })]),
    );
  });
});
