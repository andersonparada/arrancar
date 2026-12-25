import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDePrueba,
  haceDias,
  instalarDestinoFalso,
  prepararEscenario,
  primerDiaDelMes,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
/** El día 1 del mes en curso: así la revisión no suma el aviso del mes partido. */
const FECHA_DE_INICIO = primerDiaDelMes(0);
const ANTERIOR = haceDias(1, FECHA_DE_INICIO);

let escenario: EscenarioDeDocumentos;

const carga = () => `/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`;

async function registrar(fechaEmision: string): Promise<string> {
  const respuesta = await escenario.cuenta.propietario.post(
    RUTA_DOCUMENTOS,
    documentoDePrueba(escenario, { fechaEmision }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento.id as string;
}

async function anular(id: string): Promise<void> {
  const respuesta = await escenario.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${id}/anular`, {
    causa: 'error_de_captura',
    motivo: 'Se registró por error',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function revision() {
  const { cuerpo } = await escenario.cuenta.propietario.get(`${carga()}/revision-de-cierre`);
  const libro = cuerpo.modulos.find(
    (modulo: { nombreDelModulo: string }) => modulo.nombreDelModulo === 'Libro de compras',
  );
  return { pideMotivo: cuerpo.pideMotivo, hallazgos: libro?.hallazgos ?? [] };
}

beforeAll(async () => {
  instalarDestinoFalso();
  escenario = await prepararEscenario(entorno, 'comprasanteriorescierre');
  await escenario.cuenta.propietario.put(carga(), { fechaDeInicio: FECHA_DE_INICIO });
});

afterAll(() => vi.restoreAllMocks());

describe('revisión del cierre: compras emitidas antes del inicio', () => {
  it('cuenta las vigentes emitidas antes, sin pedir motivo: ninguna, una, varias y sin las anuladas', async () => {
    await registrar(FECHA_DE_INICIO);
    expect((await revision()).hallazgos).toEqual([]);

    await registrar(ANTERIOR);
    const conUna = await revision();
    expect(conUna.pideMotivo).toBe(false);
    expect(conUna.hallazgos).toEqual([
      expect.objectContaining({
        codigo: 'compras_anteriores_al_inicio',
        nivel: 'aviso',
        mensaje: expect.stringContaining('Hay 1 documento de compra'),
        destino: { ruta: '/libro-de-compras/documentos', texto: 'Ver los documentos de compra' },
      }),
    ]);

    const anulado = await registrar(ANTERIOR);
    await registrar(haceDias(5, FECHA_DE_INICIO));
    await anular(anulado);
    expect((await revision()).hallazgos[0].mensaje).toContain('Hay 2 documentos de compra');
  });
});
