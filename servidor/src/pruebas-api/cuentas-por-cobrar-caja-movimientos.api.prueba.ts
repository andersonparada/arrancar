import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  MOVIMIENTOS,
  autorizarRetiro,
  armarEscenarioDeCaja,
  cajaConTurno,
  ingresar,
  type EscenarioDeCaja,
} from './soporte/escenario-de-caja.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCaja;
let cajaId: string;
let turnoId: string;

const movimiento = (cambios: Record<string, unknown>) => ({
  turnoId,
  tipo: 'ingreso',
  medioId: e.efectivo,
  monto: '10.00',
  conceptoId: e.conceptoDeIngreso,
  ...cambios,
});

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Movimientos de caja', 'propietariomovimientos');
  ({ cajaId, turnoId } = await cajaConTurno(e.ana, 'Caja de Ana'));
});

describe('movimientos de caja: registrar', () => {
  it('un ingreso queda con su número, su medio y su concepto', async () => {
    const respuesta = await ingresar(e, e.ana, { turnoId, monto: '35.50' });

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      tipo: 'ingreso',
      monto: '35.50',
      medio: 'Efectivo',
      concepto: 'Aporte',
      confirmacion: 'no_aplica',
      estado: 'vigente',
      cajaId,
    });
    const segundo = await ingresar(e, e.ana, { turnoId });
    expect(segundo.cuerpo.numero).toBe(respuesta.cuerpo.numero + 1);
    const lista = await e.ana.get(`${MOVIMIENTOS}?turnoId=${turnoId}`);
    expect(lista.cuerpo.map((m: { id: string }) => m.id)).toEqual(
      expect.arrayContaining([respuesta.cuerpo.id, segundo.cuerpo.id]),
    );
  });

  it('cada tipo exige su permiso: Ana no puede confirmar ni anular', async () => {
    const ingreso = (await ingresar(e, e.ana, { turnoId })).cuerpo.id;

    const anular = await e.ana.post(`${MOVIMIENTOS}/${ingreso}/anular`, { motivo: 'x' });
    const confirmar = await e.ana.post(`${MOVIMIENTOS}/${ingreso}/confirmar`, {});

    expect(anular.estado).toBe(403);
    expect(confirmar.estado).toBe(403);
  });

  it('el encargado no tiene el permiso de ingresar', async () => {
    const respuesta = await ingresar(e, e.encargado, { turnoId });

    expect(respuesta.estado).toBe(403);
  });

  it('un movimiento con la misma clave de idempotencia no se registra dos veces', async () => {
    const clave = randomUUID();

    const primero = await e.ana.post(MOVIMIENTOS, movimiento({ claveDeIdempotencia: clave }));
    const segundo = await e.ana.post(MOVIMIENTOS, movimiento({ claveDeIdempotencia: clave }));

    expect(segundo.cuerpo.id).toBe(primero.cuerpo.id);

    const distinto = await e.ana.post(MOVIMIENTOS, movimiento({ claveDeIdempotencia: clave, monto: '999.00' }));
    expect(distinto.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
  });

  it('no deja registrar con un medio de otra clase ni con montos inválidos', async () => {
    const tarjeta = await e.ana.post(MOVIMIENTOS, movimiento({ medioId: e.tarjeta }));
    const negativo = await e.ana.post(MOVIMIENTOS, movimiento({ monto: '0.00' }));
    const sinConcepto = await e.ana.post(MOVIMIENTOS, movimiento({ conceptoId: null }));

    expect(tarjeta.cuerpo.error.codigo).toBe('medio_no_permitido_en_caja');
    expect(negativo.estado).toBe(400);
    expect(sinConcepto.estado).toBe(400);
  });

  it('una compra de inventario se rechaza si la empresa no controla existencias (Inventarios no está activo)', async () => {
    const respuesta = await e.ana.post(
      MOVIMIENTOS,
      movimiento({
        tipo: 'compra_de_inventario',
        conceptoId: null,
        compra: { bodegaId: randomUUID(), proveedorLibre: 'Mercado', renglones: [] },
      }),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('requiere_inventarios');
  });
});

describe('movimientos de caja: segunda persona', () => {
  it('un retiro sin autorización se rechaza, y con la del encargado se registra una sola vez', async () => {
    const retiro = (autorizacionId: string | null) =>
      e.ana.post(MOVIMIENTOS, movimiento({ tipo: 'retiro', conceptoId: null, monto: '20.00', autorizacionId }));
    const sin = await retiro(null);
    expect(sin.cuerpo.error.codigo).toBe('autorizacion_requerida');

    const id = await autorizarRetiro(e, { solicitante: e.ana, cajaId, turnoId, centavos: 2000 });
    const con = await retiro(id);
    const repetida = await retiro(id);

    expect(con.estado).toBe(201);
    expect(con.cuerpo).toMatchObject({ tipo: 'retiro', monto: '20.00' });
    expect(repetida.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('la autorización de un monto no sirve para otro', async () => {
    const id = await autorizarRetiro(e, { solicitante: e.ana, cajaId, turnoId, centavos: 2000 });

    const respuesta = await e.ana.post(
      MOVIMIENTOS,
      movimiento({ tipo: 'retiro', conceptoId: null, monto: '25.00', autorizacionId: id }),
    );

    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('un gasto con el tope en cero exige autorización', async () => {
    const respuesta = await e.ana.post(
      MOVIMIENTOS,
      movimiento({ tipo: 'gasto', conceptoId: e.conceptoDeGasto, monto: '5.00' }),
    );

    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_requerida');
  });
});

describe('movimientos de caja: anular', () => {
  it('un ingreso se anula con motivo y queda en la auditoría tal como estaba', async () => {
    const ingreso = (await ingresar(e, e.ana, { turnoId, monto: '12.00' })).cuerpo.id as string;

    const anulado = await e.encargado.post(`${MOVIMIENTOS}/${ingreso}/anular`, { motivo: 'Se registró dos veces' });

    expect(anulado.estado).toBe(204);
    expect((await e.ana.get(`${MOVIMIENTOS}/${ingreso}`)).cuerpo.estado).toBe('anulada');
    const [fila] = await comoPropietario<{ accion: string; motivo: string; anterior: { monto: string } }>(
      `select accion, motivo, anterior from core.auditoria
        where empresa_id = $1 and recurso = 'cuentas-por-cobrar.movimientos' and registro_id = $2`,
      [e.cuenta.empresaId, ingreso],
    );
    expect(fila).toMatchObject({ accion: 'anular', motivo: 'Se registró dos veces', anterior: { monto: '12.00' } });
    const otra = await e.encargado.post(`${MOVIMIENTOS}/${ingreso}/anular`, { motivo: 'otra vez' });
    expect(otra.cuerpo.error.codigo).toBe('movimiento_ya_anulado');
  });

  it('la anulación exige el motivo', async () => {
    const ingreso = (await ingresar(e, e.ana, { turnoId })).cuerpo.id as string;

    expect((await e.encargado.post(`${MOVIMIENTOS}/${ingreso}/anular`, { motivo: ' ' })).estado).toBe(400);
  });
});

describe('movimientos de caja: cada cajera ve solo lo suyo', () => {
  it('Beto no ve los movimientos de la caja de Ana ni puede registrar en su turno', async () => {
    const ingreso = (await ingresar(e, e.ana, { turnoId })).cuerpo.id as string;

    expect((await e.beto.get(`${MOVIMIENTOS}/${ingreso}`)).estado).toBe(404);
    expect((await e.beto.get(`${MOVIMIENTOS}?turnoId=${turnoId}`)).cuerpo).toEqual([]);
    expect((await ingresar(e, e.beto, { turnoId })).estado).toBe(404);
  });
});
