/**
 * Asignaciones de costos (CU-5): Cuentas por pagar también da de baja el documento del libro, y Cultivos se entera: el
 * aviso llega a todos los oyentes menos al destino que pidió la baja.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;

const RUTA_DEL_DESTINO = '/api/cuentas-por-pagar/documentos';

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'asigcxp', ['bancos', 'cuentas-por-pagar']);
});

async function facturaAsignada() {
  const cicloId = await nuevoCicloDe(e);
  const { documentoId, lineaId } = await registrarFactura(e);
  const asignada = await propietarioDe(e).post(
    RUTA,
    cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, cicloId, monto: '500' }),
  );
  expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
  return documentoId;
}

const idEnElDestino = async (documentoId: string) =>
  (
    await consultar<{ id: string }>('select id from cuentas_por_pagar.documentos where documento_id = $1', [
      documentoId,
    ])
  )[0]!.id;

const estadoEnElLibro = async (id: string) =>
  (await consultar<{ estado: string }>('select estado from libro_de_compras.documentos where id = $1', [id]))[0]
    ?.estado;

describe('dar de baja desde Cuentas por pagar un documento con costos asignados', () => {
  it('anular se rechaza y el documento sigue vigente', async () => {
    const documentoId = await facturaAsignada();

    const respuesta = await propietarioDe(e).post(`${RUTA_DEL_DESTINO}/${await idEnElDestino(documentoId)}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se registró por error',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('documento_con_asignaciones');
    expect(await estadoEnElLibro(documentoId)).not.toBe('anulado');
  });

  it('eliminar se rechaza con el error del módulo y no con uno de llave', async () => {
    const documentoId = await facturaAsignada();

    const respuesta = await propietarioDe(e).delete(`${RUTA_DEL_DESTINO}/${await idEnElDestino(documentoId)}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('documento_con_asignaciones');
  });
});
