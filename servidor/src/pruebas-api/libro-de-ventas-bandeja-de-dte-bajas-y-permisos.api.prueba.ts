/**
 * La bandeja de DTE emitidos (LV-4): cómo las bajas devuelven la fila a la bandeja, descartar y restaurar, los
 * permisos y el aislamiento entre cuentas.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import {
  auditoriaDeEmitidos,
  filaDeEmitidos,
  listarEmitidos,
  registrarEmitidos,
  ReservaDeEmitidos,
  RUTA_DTE_EMITIDOS,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';

const entorno = usarEntornoApi();
const RUTA = RUTA_DTE_EMITIDOS;
let escenario: EscenarioDeVentas;
let ajeno: EscenarioDeVentas;

const propietario = (): ClienteApi => escenario.cuenta.propietario;
const reserva = new ReservaDeEmitidos();
const tomar = (clase: Parameters<ReservaDeEmitidos['tomar']>[0]) => reserva.tomar(clase);
const fila = filaDeEmitidos;
const xls = xlsDeEmitidos;
const subir = subirEmitidos;
const listar = (consulta = '') => listarEmitidos(propietario(), consulta);
const registrar = (ids: string[], extra: Record<string, unknown> = {}) => registrarEmitidos(propietario(), ids, extra);
const auditoriaDe = auditoriaDeEmitidos;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasbandejabajas');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventasbandejaajeno');
  await reserva.subir(propietario());
});

afterAll(() => vi.restoreAllMocks());

describe('las bajas devuelven la fila a la bandeja', () => {
  const baja = (documentoId: string, cuerpo: Record<string, unknown>) =>
    propietario().post(`${RUTA_DOCUMENTOS_DE_VENTA}/${documentoId}/anular`, cuerpo);

  it('anular por error de captura la deja pendiente y se puede registrar de nuevo (el número queda libre)', async () => {
    const dte = tomar('normal');
    const { documentoId } = (await registrar([dte.id])).cuerpo.resultados[0];

    const anulada = await baja(documentoId, { causa: 'error_de_captura', motivo: 'Se registró mal' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const [pendiente] = await listar(`?busqueda=${dte.numero}`);
    expect(pendiente).toMatchObject({ id: dte.id, estado: 'pendiente', documentoId: null });

    const otraVez = await registrar([dte.id]);

    expect(otraVez.cuerpo.resultados[0].documentoId, JSON.stringify(otraVez.cuerpo)).toEqual(expect.any(String));
  });

  it('anulado por el emisor en la SAT la fila sigue registrada; eliminar el documento la deja pendiente', async () => {
    const anulable = tomar('normal');
    const eliminable = tomar('normal');
    const idAnulable = (await registrar([anulable.id])).cuerpo.resultados[0].documentoId;
    const idEliminable = (await registrar([eliminable.id])).cuerpo.resultados[0].documentoId;

    await baja(idAnulable, { causa: 'fel_anulada_en_la_sat', motivo: 'Anulada', fechaDeAnulacion: HOY });
    await propietario().delete(`${RUTA_DOCUMENTOS_DE_VENTA}/${idEliminable}`);

    const filas = await listar(`?busqueda=${anulable.numero}`);
    expect(filas[0]).toMatchObject({ id: anulable.id, estado: 'registrado', documentoId: idAnulable });
    const [liberada] = await listar(`?busqueda=${eliminable.numero}`);
    expect(liberada).toMatchObject({ id: eliminable.id, estado: 'pendiente', documentoId: null });
  });

  it('eliminar una factura limpia suelta la factura afectada del borrador de una nota de la bandeja', async () => {
    const factura = tomar('normal');
    const nota = tomar('nota');
    const { documentoId } = (await registrar([factura.id])).cuerpo.resultados[0];
    const completa = await propietario().patch(RUTA, { ids: [nota.id], cambios: { documentoAfectadoId: documentoId } });
    expect(completa.estado, JSON.stringify(completa.cuerpo)).toBe(200);

    const borrada = await propietario().delete(`${RUTA_DOCUMENTOS_DE_VENTA}/${documentoId}`);

    expect(borrada.estado, JSON.stringify(borrada.cuerpo)).toBe(200);
    const [pendiente] = await listar(`?busqueda=${nota.numero}`);
    expect(pendiente.documentoAfectadoId ?? null).toBeNull();
  });

  it('registrar a mano un documento con la misma autorización deja registrada la fila', async () => {
    const dte = tomar('normal');

    const manual = await propietario().post(RUTA_DOCUMENTOS_DE_VENTA, {
      tipoDte: 'FACT',
      clienteId: escenario.clienteId,
      serie: dte.serie,
      numero: dte.numero,
      autorizacionFel: dte.autorizacionFel,
      fechaEmision: HOY,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '1120.00' }],
    });

    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    const [fila1] = await listar(`?busqueda=${dte.numero}`);
    expect(fila1).toMatchObject({ estado: 'registrado', documentoId: manual.cuerpo.documento.id });
  });
});

describe('descartar y restaurar', () => {
  it('descarta con motivo y lo audita; restaura y lo audita; el motivo es obligatorio', async () => {
    const dte = tomar('normal');

    const sinMotivo = await propietario().post(`${RUTA}/descartar`, { ids: [dte.id], motivo: ' ' });
    const descartada = await propietario().post(`${RUTA}/descartar`, { ids: [dte.id], motivo: 'No es de esta finca' });
    const restaurada = await propietario().post(`${RUTA}/${dte.id}/restaurar`);

    expect(sinMotivo.estado).toBe(400);
    expect(descartada.cuerpo.elementos[0]).toMatchObject({
      estado: 'descartado',
      motivoDeDescarte: 'No es de esta finca',
    });
    expect(restaurada.cuerpo).toMatchObject({ estado: 'pendiente', motivoDeDescarte: null });
    expect(await auditoriaDe('descartar', dte.id)).toEqual([{ motivo: 'No es de esta finca' }]);
    expect(await auditoriaDe('reactivar', dte.id)).toHaveLength(1);
  });
});

describe('permisos y aislamiento', () => {
  const con = (apellidos: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: apellidos.split(' ')[0]!,
      apellidos: 'Bandeja',
      permisos,
    });

  it('cada acción exige su permiso', async () => {
    const dte = tomar('normal');
    const solo = await con('Solo Ver', ['libro-de-ventas.documentos.ver']);
    const importador = await con('Importador', ['libro-de-ventas.documentos.importar']);
    const descartador = await con('Descartador', ['libro-de-ventas.dte-emitidos.descartar']);

    expect((await solo.get(RUTA)).estado).toBe(403);
    expect((await subir(solo, xls([fila()]))).estado).toBe(403);
    expect((await importador.get(RUTA)).estado).toBe(200);
    expect((await importador.post(`${RUTA}/registrar`, { ids: [dte.id] })).estado).toBe(403);
    expect((await importador.post(`${RUTA}/descartar`, { ids: [dte.id], motivo: 'x' })).estado).toBe(403);
    expect((await descartador.post(`${RUTA}/descartar`, { ids: [dte.id], motivo: 'x' })).estado).toBe(200);
    expect((await entorno.nuevoCliente().get(RUTA)).estado).toBe(401);
  });

  it('otra cuenta no ve las filas ni puede registrarlas o descartarlas', async () => {
    const dte = tomar('normal');

    const lista = await ajeno.cuenta.propietario.get(RUTA);
    const registrada = await ajeno.cuenta.propietario.post(`${RUTA}/registrar`, { ids: [dte.id] });
    const descartada = await ajeno.cuenta.propietario.post(`${RUTA}/descartar`, { ids: [dte.id], motivo: 'x' });

    expect(lista.cuerpo.elementos.map((f: { id: string }) => f.id)).not.toContain(dte.id);
    expect(registrada.cuerpo.resultados[0].error.codigo).toBe('no_encontrado');
    expect(descartada.estado).toBe(404);
  });
});
