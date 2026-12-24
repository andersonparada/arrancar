/**
 * Las reglas de Bancos (CT-5) y la pregunta `estado_de_la_fecha`: lo que Bancos hace sin origen se contabiliza, y con el
 * mes cerrado Bancos y el Libro de compras no ofrecen deshacerlo «como si nunca hubiera existido».
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  ORIGEN_DE_DOCUMENTOS,
  RUTA_DE_PARTIDAS,
  enlazarRol,
  prepararEscenarioDeHechos,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { conceptoGeneral, crearCuentaBancaria, inversosDe } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
const ORIGEN_DE_MOVIMIENTOS = 'bancos.movimientos';
let escenario: EscenarioDeHechos;
let cuentaBancariaId = '';
let conceptoBancarioId = '';
let cuentaDelBanco = '';

const propietario = () => escenario.cuenta.propietario;
const partidasDe = async (origenModulo: string, origenDocumentoId: string) =>
  (await propietario().get(`${RUTA_DE_PARTIDAS}?origenModulo=${origenModulo}&origenDocumentoId=${origenDocumentoId}`))
    .cuerpo.elementos;

const nota = (cambios: Record<string, unknown> = {}) => ({
  cuentaBancariaId,
  conceptoId: conceptoBancarioId,
  tipo: 'debito',
  fecha: '2026-01-10',
  monto: '100.00',
  referencia: 'Nota',
  beneficiario: null,
  observaciones: null,
  ...cambios,
});

async function emitirCheque(fecha: string): Promise<{ chequeId: string; movimientoId: string }> {
  const siguiente = await propietario().get(`/api/bancos/cuentas-bancarias/${cuentaBancariaId}/siguiente-cheque`);
  const emitido = await propietario().post(`/api/bancos/cheques/${siguiente.cuerpo.id}/emitir`, {
    fecha,
    monto: '40.00',
    beneficiario: 'Proveedor',
    noNegociable: true,
    conceptoId: conceptoBancarioId,
    referencia: null,
    observaciones: null,
  });
  expect(emitido.estado, JSON.stringify(emitido.cuerpo)).toBe(200);
  return { chequeId: siguiente.cuerpo.id as string, movimientoId: emitido.cuerpo.id as string };
}

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'hechosbancos');
  const crear = (codigo: string, nombre: string, resultados: boolean) =>
    propietario().post('/api/contabilidad/cuentas', {
      codigo,
      nombre,
      esDeDetalle: true,
      naturaleza: 'deudora',
      tipo: resultados ? 'resultados' : 'balance',
      rubro: resultados ? 'gastos_de_administracion' : 'efectivo',
      claseDeFlujo: resultados ? 'operacion' : 'efectivo',
    });
  cuentaDelBanco = (await crear('1.4', 'Banco', false)).cuerpo.id;
  const gastoBancario = (await crear('2.2', 'Gastos bancarios', true)).cuerpo.id;
  conceptoBancarioId = await conceptoGeneral(propietario());
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Cuenta de hechos');
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaId: cuentaDelBanco });
  await enlazarRol(escenario, { rol: 'concepto_bancario', llave: conceptoBancarioId, cuentaId: gastoBancario });
  const chequera = await propietario().post(`/api/bancos/cuentas-bancarias/${cuentaBancariaId}/chequeras`, {
    serie: null,
    desde: 1,
    hasta: 20,
  });
  expect(chequera.estado, JSON.stringify(chequera.cuerpo)).toBe(201);
});

describe('contabilizar lo que Bancos hace sin origen', () => {
  it('una nota de débito queda como partida del banco contra su concepto, y eliminarla con el mes abierto la anula', async () => {
    const creada = await propietario().post('/api/bancos/notas', nota({ fecha: '2026-02-10' }));
    const [partida] = await partidasDe(ORIGEN_DE_MOVIMIENTOS, creada.cuerpo.id);

    const ficha = (await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo;
    expect(ficha).toMatchObject({ estado: 'contabilizada', total: '100.00' });
    expect(ficha.lineas.map((l: { cuentaCodigo: string }) => l.cuentaCodigo)).toEqual(['2.2', '1.4']); // el Debe primero (4O7)

    const eliminada = await propietario().delete(`/api/bancos/notas/${creada.cuerpo.id}`, { motivo: 'Duplicada' });

    expect(eliminada.estado, JSON.stringify(eliminada.cuerpo)).toBe(204);
    expect((await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo.estado).toBe('anulada');
  });

  it('un cheque anulado con el mes abierto, sin inverso, anula su partida', async () => {
    const { chequeId, movimientoId } = await emitirCheque('2026-02-12');
    const [partida] = await partidasDe(ORIGEN_DE_MOVIMIENTOS, movimientoId);
    expect(partida).toMatchObject({ estado: 'contabilizada', glosa: expect.stringContaining('Cheque') });

    await propietario().post(`/api/bancos/cheques/${chequeId}/anular`, { motivo: 'Error' });

    expect((await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo.estado).toBe('anulada');
  });
});

describe('con el mes cerrado en Contabilidad', () => {
  let notaId = '';
  let chequeId = '';
  let chequeMovimientoId = '';
  let documentoId = '';

  beforeAll(async () => {
    notaId = (await propietario().post('/api/bancos/notas', nota())).cuerpo.id;
    ({ chequeId, movimientoId: chequeMovimientoId } = await emitirCheque('2026-01-12'));
    documentoId = await new DocumentosPorPagarDePrueba(escenario, '2026-01-15').registrar({
      fechaRecepcion: '2026-01-15',
    });
    const cierre = await cerrarMes(propietario(), 1, { motivo: 'Prueba de cierre con hechos de Bancos' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  });

  it('eliminar una nota del mes cerrado se rechaza: se anula', async () => {
    const respuesta = await propietario().delete(`/api/bancos/notas/${notaId}`, { motivo: 'Duplicada' });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('movimiento_en_periodo_contable_cerrado');
    expect(await partidasDe(ORIGEN_DE_MOVIMIENTOS, notaId)).toHaveLength(1);
  });

  it('anular el cheque del mes cerrado crea su inverso y reversa la partida, sin veto', async () => {
    const respuesta = await propietario().post(`/api/bancos/cheques/${chequeId}/anular`, { motivo: 'Error' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await inversosDe(propietario(), cuentaBancariaId)).toHaveLength(1);
    const partidas = await partidasDe(ORIGEN_DE_MOVIMIENTOS, chequeMovimientoId);
    expect(partidas).toHaveLength(2);
    expect(partidas.filter((p: { estado: string }) => p.estado === 'contabilizada')).toHaveLength(2);
  });

  it('eliminar un documento del libro del mes cerrado se rechaza: se anula', async () => {
    const respuesta = await propietario().delete(`${RUTA_DOCUMENTOS}/${documentoId}`);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('documento_contabilizado_en_periodo_cerrado');
    expect(await partidasDe(ORIGEN_DE_DOCUMENTOS, documentoId)).toHaveLength(1);
  });
});
