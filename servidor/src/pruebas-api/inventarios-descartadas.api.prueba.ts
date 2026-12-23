/** La lista de lo descartado de «Por recibir» (INV-5d), con la base real: filtros, páginas, permisos y aislamiento. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  prepararRecepciones,
  registrarDocumento,
  RUTA_POR_RECIBIR,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const RUTA = `${RUTA_POR_RECIBIR}/descartadas`;
const ANTERIOR = { fechaEmision: '2025-12-20', fechaRecepcion: '2025-12-20' };
let e: EscenarioDeRecepciones;

const listar = async (consulta = '') => (await e.cuenta.propietario.get(`${RUTA}${consulta}`)).cuerpo;
const idsDe = (lineas: Array<{ lineaId: string }>) => lineas.map((linea) => linea.lineaId);

async function descartada(cambios: Record<string, unknown> = {}) {
  const documento = await registrarDocumento(e, cambios);
  const lineaId = documento.lineaIds[0]!;
  const respuesta = await e.cuenta.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, { motivo: 'Gasto' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return { documentoId: documento.documentoId, lineaId };
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'descartadas');
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
});

describe('lista de descartadas', () => {
  it('trae quién, cuándo, motivo y causa; marca el descarte viejo sin causa y se puede devolver', async () => {
    const posterior = await descartada();
    const anterior = await descartada(ANTERIOR);
    const vieja = await descartada(ANTERIOR);
    // Como quedó antes de este paso, otro día y por otro usuario (lo que el disparador deja mover).
    await comoPropietario(
      `update inventarios.descartes_de_lineas set creado_en = '2026-01-15T12:00:00Z' where linea_de_documento_id = $1`,
      [posterior.lineaId],
    );
    await comoPropietario('alter table inventarios.descartes_de_lineas disable trigger descartes_de_lineas_fijos', []);
    await comoPropietario('update inventarios.descartes_de_lineas set causa = null where linea_de_documento_id = $1', [
      vieja.lineaId,
    ]);
    await comoPropietario('alter table inventarios.descartes_de_lineas enable trigger descartes_de_lineas_fijos', []);

    const { lineas, total, proveedores } = await listar();

    expect(total).toBe(3);
    expect(idsDe(lineas)).toEqual([vieja.lineaId, anterior.lineaId, posterior.lineaId]);
    expect(lineas[1]).toMatchObject({ causa: 'saldos_iniciales', sinCausa: false, costo: '1000.00', motivo: 'Gasto' });
    expect(lineas.map((linea: { sinCausa: boolean }) => linea.sinCausa)).toEqual([true, false, false]);
    expect(lineas[2]).toMatchObject({ causa: null, descartadaEn: '2026-01-15T12:00:00.000Z' });
    expect(lineas[2].descartadaPorNombre).toEqual(expect.any(String));
    expect(proveedores).toEqual([{ id: e.proveedorId, nombre: expect.any(String) }]);
  });

  it('filtra por emisión y proveedor, juntos y por separado, y pagina sin repetir ni saltar', async () => {
    await comoPropietario(`update inventarios.descartes_de_lineas set creado_en = '2026-02-01T00:00:00Z'`, []);

    const anteriores = await listar('?hasta=2025-12-31');
    const recientes = await listar(`?desde=${HOY}&proveedorId=${e.proveedorId}`);
    const otroProveedor = await listar(`?proveedorId=${crypto.randomUUID()}`);
    const primera = await listar('?limite=2');
    const segunda = await listar('?limite=2&pagina=2');

    expect([anteriores.total, recientes.total, otroProveedor.total]).toEqual([2, 1, 0]);
    expect([primera.total, primera.lineas.length, segunda.lineas.length]).toEqual([3, 2, 1]);
    expect(new Set([...idsDe(primera.lineas), ...idsDe(segunda.lineas)]).size).toBe(3);
  });

  it('no sale lo devuelto ni lo de un documento anulado', async () => {
    const devuelta = await descartada();
    const anulada = await descartada();
    await e.cuenta.propietario.post(`${RUTA_POR_RECIBIR}/${devuelta.lineaId}/devolver`, {});
    await e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${anulada.documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Error',
    });

    const { lineas, total } = await listar();

    expect(total).toBe(3);
    expect(idsDe(lineas)).not.toContain(devuelta.lineaId);
    expect(idsDe(lineas)).not.toContain(anulada.lineaId);
  });

  it('con solo ver se ve la lista y no se devuelve; sin él, 403; otra cuenta no ve nada', async () => {
    const [{ lineaId }] = (await listar()).lineas;
    const lector = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Lector',
      apellidos: 'Descartes',
      permisos: ['inventarios.recepciones.ver'],
    });
    const sinPermiso = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Otro',
      apellidos: 'Usuario',
      permisos: ['inventarios.bodegas.ver'],
    });
    const ajena = await prepararRecepciones(entorno, 'descartadasajena');

    expect((await lector.get(RUTA)).cuerpo.total).toBe(3);
    expect((await lector.post(`${RUTA_POR_RECIBIR}/${lineaId}/devolver`, {})).estado).toBe(403);
    expect((await sinPermiso.get(RUTA)).estado).toBe(403);
    expect((await ajena.cuenta.propietario.get(RUTA)).cuerpo).toMatchObject({ total: 0, proveedores: [] });
  });
});
