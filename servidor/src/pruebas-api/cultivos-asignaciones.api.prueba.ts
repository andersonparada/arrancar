/**
 * Asignaciones de costos (CU-5): la bandeja, la fecha del origen, la suma por línea o movimiento (con asignaciones a la
 * vez), lo que no se asigna (inventario, concepto marcado, pago de jornales), el auxiliar, la anulación y la auditoría.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso, consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  RUTA_POR_ASIGNAR,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;

const propietario = () => propietarioDe(e);
const deLinea = (lineaId: string, cicloId: string | null, monto: string) =>
  cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, cicloId, monto });
const deMovimiento = (movimientoId: string, cicloId: string, monto: string) =>
  cuerpoDeAsignacion(e, { origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto });
const bandeja = async () => (await propietario().get(RUTA_POR_ASIGNAR)).cuerpo;
const costosDe = async (cicloId: string) => (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asignaciones');
});

afterAll(() => vi.restoreAllMocks());

describe('asignar una línea de compra', () => {
  it('carga al ciclo la fecha del documento, deja la fila del auxiliar y baja lo que queda por asignar', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { lineaId } = await registrarFactura(e);
    const antes = (await bandeja()).lineas.find((l: { lineaId: string }) => l.lineaId === lineaId);

    const creada = await propietario().post(RUTA, deLinea(lineaId, cicloId, '400.00'));

    expect(antes).toMatchObject({ costo: '1000.00', asignado: '0.00', porAsignar: '1000.00' });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ monto: '400.00', estado: 'vigente', cicloId, avisos: [] });
    expect(creada.cuerpo.fecha).toBe(creada.cuerpo.fechaDelOrigen);
    const despues = (await bandeja()).lineas.find((l: { lineaId: string }) => l.lineaId === lineaId);
    expect(despues).toMatchObject({ asignado: '400.00', porAsignar: '600.00' });
    const costos = await costosDe(cicloId);
    expect(costos.filas).toEqual([expect.objectContaining({ origen: 'asignacion', monto: '400.00' })]);
    expect((await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.estado).toBe('en_curso');
  });

  it('la suma de lo asignado no pasa del costo y asignarlo todo la saca de la bandeja', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { lineaId } = await registrarFactura(e);
    await propietario().post(RUTA, deLinea(lineaId, cicloId, '700'));

    const pasada = await propietario().post(RUTA, deLinea(lineaId, cicloId, '300.01'));
    const justa = await propietario().post(RUTA, deLinea(lineaId, cicloId, '300'));

    expect(pasada.estado).toBe(422);
    expect(pasada.cuerpo.error).toMatchObject({ codigo: 'asignacion_mayor_que_la_linea' });
    expect(justa.estado).toBe(201);
    expect((await bandeja()).lineas.map((l: { lineaId: string }) => l.lineaId)).not.toContain(lineaId);
  });

  it('dos asignaciones a la vez de la misma línea no pasan juntas del costo', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { lineaId } = await registrarFactura(e);

    const respuestas = await Promise.all([
      propietario().post(RUTA, deLinea(lineaId, cicloId, '600')),
      propietario().post(RUTA, deLinea(lineaId, cicloId, '600')),
    ]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    const suma = await consultar<{ total: string }>(
      "select sum(monto)::text as total from cultivos.asignaciones where linea_de_documento_id = $1 and estado = 'vigente'",
      [lineaId],
    );
    expect(suma[0]?.total).toBe('600.00');
  });

  it('a la bolsa común de una localidad no toca ningún ciclo', async () => {
    const { lineaId } = await registrarFactura(e);

    const creada = await propietario().post(RUTA, {
      ...deLinea(lineaId, null, '250'),
      localidadId: e.siembras.localidadId,
    });

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ cicloId: null, cicloCodigo: null });
    const filas = await propietario().get(`${RUTA}?soloBolsa=true`);
    expect(filas.cuerpo.map((a: { id: string }) => a.id)).toContain(creada.cuerpo.id);
    const sinDestino = await propietario().post(RUTA, deLinea(lineaId, null, '1'));
    expect(sinDestino.estado).toBe(400);
  });
});

describe('lo que no se asigna', () => {
  it('una línea que ya entró a Inventarios no está en la bandeja ni se asigna', async () => {
    const cicloId = await nuevoCicloDe(e);
    const concepto = await propietario().post('/api/libro-de-compras/conceptos-de-gasto', {
      nombre: 'Semilla comprada',
      tipoPorOmision: 'bien',
      esProductoAgropecuario: false,
      esActivoFijo: false,
      esInventario: true,
      activo: true,
    });
    expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
    const { lineaId } = await registrarFactura(e, {
      lineas: [{ conceptoId: concepto.cuerpo.id, total: '560.00', esInventario: true }],
    });

    const respuesta = await propietario().post(RUTA, deLinea(lineaId, cicloId, '100'));

    expect((await bandeja()).lineas.map((l: { lineaId: string }) => l.lineaId)).not.toContain(lineaId);
    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('linea_no_asignable');
  });

  it('una línea con costo asignado no se puede llevar al inventario (ni descartada y devuelta a la bandeja)', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { documentoId, lineaId } = await registrarFactura(e);
    await consultar("update libro_de_compras.lineas_de_documento set tipo = 'bien' where id = $1", [lineaId]);
    const operador = await operadorDeLaCuenta(e.siembras.cuenta);
    const marcar = () =>
      mediador.enviar(operador, 'libro-de-compras.cambiar_marca_de_inventario', {
        lineaId,
        documentoId,
        esInventario: true,
        motivo: 'Devuelta a la bandeja',
      });
    const creada = await propietario().post(RUTA, deLinea(lineaId, cicloId, '100'));

    await expect(marcar()).rejects.toMatchObject({ codigo: 'linea_con_asignaciones' });
    await propietario().post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Ciclo equivocado' });
    await expect(marcar()).resolves.toBeUndefined();
  });

  it('un concepto marcado como no asignable a producción se rechaza y no sale en la bandeja', async () => {
    const cicloId = await nuevoCicloDe(e);
    const concepto = await propietario().post('/api/libro-de-compras/conceptos-de-gasto', {
      nombre: 'Intereses del crédito',
      tipoPorOmision: 'servicio',
      esProductoAgropecuario: false,
      esActivoFijo: false,
      noAsignableAProduccion: true,
      activo: true,
    });
    const { lineaId } = await registrarFactura(e, { lineas: [{ conceptoId: concepto.cuerpo.id, total: '112.00' }] });

    const respuesta = await propietario().post(RUTA, deLinea(lineaId, cicloId, '50'));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('concepto_no_asignable');
    expect((await bandeja()).lineas.map((l: { lineaId: string }) => l.lineaId)).not.toContain(lineaId);
  });

  it('una nota de crédito no se asigna', async () => {
    const cicloId = await nuevoCicloDe(e);
    const factura = await registrarFactura(e);
    const nota = await registrarFactura(e, {
      tipo: 'nota_de_credito',
      serie: 'N',
      documentoAfectadoId: factura.documentoId,
      lineas: [{ conceptoId: e.documentos.conceptoId, total: '112.00' }],
    });

    const respuesta = await propietario().post(RUTA, deLinea(nota.lineaId, cicloId, '50'));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('linea_no_asignable');
  });
});

describe('asignar un movimiento de Bancos', () => {
  it('lleva el aviso de deducibilidad y la bandeja lo explica', async () => {
    const cicloId = await nuevoCicloDe(e);
    const movimientoId = await registrarEgreso(e, '300.00');

    const creada = await propietario().post(RUTA, deMovimiento(movimientoId, cicloId, '300'));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toEqual(['costo_sin_factura']);
    expect(creada.cuerpo.avisos[0].mensaje).toContain('Ley del IVA art. 52');
    const { movimientos, avisoSinFactura } = await bandeja();
    expect(movimientos.map((m: { movimientoId: string }) => m.movimientoId)).not.toContain(movimientoId);
    expect(avisoSinFactura).toContain('Factura Especial');
  });

  it('un pago de jornales (su concepto va a la cuenta de «Jornales por pagar») no se ofrece ni se asigna', async () => {
    const cicloId = await nuevoCicloDe(e);
    const concepto = await propietario().post('/api/bancos/conceptos', {
      nombre: 'Pago de jornales',
      aplicaA: 'debito',
      actividadDeFlujo: 'operacion',
      grupoDeFlujo: null,
      esCargoBancario: false,
      pideDatosDeIntereses: false,
      admiteFactura: false,
      activo: true,
    });
    expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
    const movimientoId = await registrarEgreso(e, '200.00', concepto.cuerpo.id);
    expect((await bandeja()).movimientos.map((m: { movimientoId: string }) => m.movimientoId)).toContain(movimientoId);

    await enlazarAJornalesPorPagar(concepto.cuerpo.id);
    const respuesta = await propietario().post(RUTA, deMovimiento(movimientoId, cicloId, '200'));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('movimiento_de_jornales_no_asignable');
    expect((await bandeja()).movimientos.map((m: { movimientoId: string }) => m.movimientoId)).not.toContain(
      movimientoId,
    );
  });
});

/** La cuenta de «Jornales por pagar» y la del concepto bancario son la misma: el pago cancela el pasivo. */
async function enlazarAJornalesPorPagar(conceptoBancarioId: string): Promise<void> {
  const empresaId = e.siembras.cuenta.empresaId;
  const [cuenta] = await consultar<{ id: string }>(
    `insert into contabilidad.cuentas (empresa_id, codigo, nombre, nivel, es_de_detalle, naturaleza, tipo, rubro, clase_de_flujo)
     values ($1, '2.1', 'Jornales por pagar', 1, true, 'acreedora', 'balance', 'beneficios_a_empleados', 'operacion') returning id`,
    [empresaId],
  );
  await consultar(
    `insert into contabilidad.enlaces (empresa_id, rol, llave, llave_nombre, cuenta_id) values
       ($1, 'jornales_por_pagar', null, null, $2), ($1, 'concepto_bancario', $3, 'Pago de jornales', $2)`,
    [empresaId, cuenta!.id, conceptoBancarioId],
  );
}

describe('anular una asignación', () => {
  it('agrega la fila contraria, libera lo asignado, audita y deja anular el documento', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { documentoId, lineaId } = await registrarFactura(e);
    const creada = await propietario().post(RUTA, deLinea(lineaId, cicloId, '1000'));
    const rechazo = await propietario().post(`/api/libro-de-compras/documentos/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se registró por error',
    });

    const anulada = await propietario().post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Ciclo equivocado' });

    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo).toBe('documento_con_asignaciones');
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Ciclo equivocado' });
    const costos = await costosDe(cicloId);
    expect(costos.filas.map((f: { monto: string }) => f.monto)).toEqual(['1000.00', '-1000.00']);
    expect(Number(costos.costoReal)).toBe(0);
    expect((await auditoriaDe(creada.cuerpo.id)).map((a) => `${a.recurso}:${a.accion}`)).toEqual([
      'cultivos.asignaciones:anular',
    ]);
    expect((await propietario().post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Otra vez' })).estado).toBe(422);
    const ahora = await propietario().post(`/api/libro-de-compras/documentos/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se registró por error',
    });
    expect(ahora.estado, JSON.stringify(ahora.cuerpo)).toBe(200);
  });

  it('un ciclo con asignaciones, aunque estén anuladas, ya no se elimina', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { lineaId } = await registrarFactura(e);
    const creada = await propietario().post(RUTA, deLinea(lineaId, cicloId, '10'));
    await propietario().post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Prueba' });

    const eliminado = await propietario().delete(`${RUTA_DE_CICLOS}/${cicloId}`);

    expect(eliminado.estado).toBe(422);
  });
});
