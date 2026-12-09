import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearImagenPng } from './soporte/imagenes.js';
import {
  MOVIMIENTOS,
  TURNOS,
  armarEscenarioDeCaja,
  cajaConTurno,
  ingresar,
  type EscenarioDeCaja,
} from './soporte/escenario-de-caja.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCaja;
let cajaDeAna: string;
let turnoDeAna: string;
let turnoDeBeto: string;

/** El depósito lleva la boleta del banco (R-17); el traslado no. */
const enTransito = async (tipo: 'deposito' | 'traslado', monto: string) => {
  const boleta =
    tipo === 'deposito'
      ? (await e.ana.subirImagen('POST', `${MOVIMIENTOS}/comprobantes`, await crearImagenPng(80, 60))).cuerpo.archivoId
      : null;
  return e.ana.post(MOVIMIENTOS, {
    turnoId: turnoDeAna,
    tipo,
    medioId: e.efectivo,
    monto,
    descripcion: 'Para el banco',
    fotoArchivoId: boleta,
  });
};

/** Lo que el encargado ve esperado en el efectivo de un turno. */
const esperado = async (turnoId: string) =>
  (await e.encargado.get(`${TURNOS}/${turnoId}/resumen`)).cuerpo.efectivoEsperado as string;

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Efectivo en tránsito', 'propietariotransito');
  ({ cajaId: cajaDeAna, turnoId: turnoDeAna } = await cajaConTurno(e.ana, 'Caja de Ana', '100.00'));
  ({ turnoId: turnoDeBeto } = await cajaConTurno(e.beto, 'Caja de Beto', '0.00'));
});

describe('depósito en tránsito', () => {
  it('sale de la caja desde que se registra, queda en tránsito y lo confirma otra persona', async () => {
    expect(await esperado(turnoDeAna)).toBe('100.00');

    const deposito = await enTransito('deposito', '30.00');

    expect(deposito.cuerpo).toMatchObject({ confirmacion: 'en_transito', confirmadoPor: null });
    expect(await esperado(turnoDeAna)).toBe('70.00');
    const pendientes = await e.encargado.get(`${MOVIMIENTOS}?confirmacion=en_transito&cajaId=${cajaDeAna}`);
    expect(pendientes.cuerpo.map((m: { id: string }) => m.id)).toContain(deposito.cuerpo.id);

    const propia = await e.ana.post(`${MOVIMIENTOS}/${deposito.cuerpo.id}/confirmar`, {});
    expect(propia.estado).toBe(403);
    const confirmado = await e.encargado.post(`${MOVIMIENTOS}/${deposito.cuerpo.id}/confirmar`, {});
    expect(confirmado.cuerpo).toMatchObject({ confirmacion: 'confirmado', confirmadoEn: expect.any(String) });
    const otra = await e.encargado.post(`${MOVIMIENTOS}/${deposito.cuerpo.id}/confirmar`, {});
    expect(otra.cuerpo.error.codigo).toBe('movimiento_ya_confirmado');
  });

  it('el depósito sin la boleta del banco no se registra', async () => {
    const sinBoleta = await e.ana.post(MOVIMIENTOS, {
      turnoId: turnoDeAna,
      tipo: 'deposito',
      medioId: e.efectivo,
      monto: '9.00',
    });

    expect(sinBoleta.cuerpo.error.codigo).toBe('deposito_sin_boleta');
  });

  it('un depósito no se anula, y un ingreso no se confirma', async () => {
    const deposito = await enTransito('deposito', '5.00');
    const ingreso = await ingresar(e, e.ana, { turnoId: turnoDeAna, monto: '5.00' });

    const anular = await e.encargado.post(`${MOVIMIENTOS}/${deposito.cuerpo.id}/anular`, { motivo: 'x' });
    const confirmar = await e.encargado.post(`${MOVIMIENTOS}/${ingreso.cuerpo.id}/confirmar`, {});

    expect(anular.cuerpo.error.codigo).toBe('movimiento_no_se_anula');
    expect(confirmar.cuerpo.error.codigo).toBe('movimiento_sin_transito');
  });
});

describe('traslado entre cajas', () => {
  it('al aceptarlo nace un ingreso ligado en el turno que recibe', async () => {
    const antesA = Number(await esperado(turnoDeAna));
    const traslado = await enTransito('traslado', '20.00');
    expect(Number(await esperado(turnoDeAna))).toBe(antesA - 20);
    expect(await esperado(turnoDeBeto)).toBe('0.00');

    const aceptado = await e.beto.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/confirmar`, {
      turnoDestinoId: turnoDeBeto,
    });

    expect(aceptado.cuerpo.confirmacion).toBe('confirmado');
    expect(await esperado(turnoDeBeto)).toBe('20.00');
    const delTurnoDeBeto = await e.beto.get(`${MOVIMIENTOS}?turnoId=${turnoDeBeto}`);
    expect(delTurnoDeBeto.cuerpo).toEqual([
      expect.objectContaining({ tipo: 'ingreso', monto: '20.00', movimientoRelacionadoId: traslado.cuerpo.id }),
    ]);
  });

  it('no se acepta en la misma caja, ni sin turno, ni dos veces', async () => {
    const traslado = await enTransito('traslado', '1.00');
    const aceptar = (cuerpo: object) => e.beto.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/confirmar`, cuerpo);

    const enLaMisma = await e.ana.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/confirmar`, {
      turnoDestinoId: turnoDeAna,
    });
    expect(enLaMisma.cuerpo.error.codigo).toBe('traslado_a_la_misma_caja');
    expect((await aceptar({})).estado).toBe(404);
    expect((await aceptar({ turnoDestinoId: turnoDeBeto })).estado).toBe(200);
    expect((await aceptar({ turnoDestinoId: turnoDeBeto })).cuerpo.error.codigo).toBe('movimiento_ya_confirmado');
  });

  it('solo lo acepta el responsable del turno que recibe, aunque no vea la caja de origen', async () => {
    const traslado = await enTransito('traslado', '2.00');
    const aceptar = (cliente: typeof e.beto) =>
      cliente.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/confirmar`, { turnoDestinoId: turnoDeBeto });

    expect((await aceptar(e.encargado)).estado).toBe(403);
    expect((await e.beto.get(`${MOVIMIENTOS}/${traslado.cuerpo.id}`)).estado).toBe(404);
    expect((await aceptar(e.beto)).cuerpo).toMatchObject({
      confirmacion: 'confirmado',
      confirmadoPor: expect.any(String),
    });
    expect(await esperado(turnoDeBeto)).not.toBe('0.00');
  });

  it('al rechazarlo el dinero vuelve a la caja de origen como un ingreso ligado', async () => {
    const antes = Number(await esperado(turnoDeAna));
    const traslado = await enTransito('traslado', '15.00');

    const rechazado = await e.encargado.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/rechazar`);

    expect(rechazado.cuerpo.confirmacion).toBe('rechazado');
    expect(Number(await esperado(turnoDeAna))).toBe(antes);
    const delTurno = await e.ana.get(`${MOVIMIENTOS}?turnoId=${turnoDeAna}&tipo=ingreso`);
    expect(delTurno.cuerpo).toContainEqual(
      expect.objectContaining({
        movimientoRelacionadoId: traslado.cuerpo.id,
        monto: '15.00',
        concepto: 'Efectivo en tránsito',
      }),
    );
    const otra = await e.encargado.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/rechazar`);
    expect(otra.cuerpo.error.codigo).toBe('movimiento_ya_confirmado');
  });
});
