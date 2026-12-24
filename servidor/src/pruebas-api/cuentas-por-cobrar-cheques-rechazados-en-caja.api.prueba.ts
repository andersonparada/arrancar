/**
 * CXC-5: un cheque recibido en caja no tiene movimiento de Bancos. Al rechazarlo se dice dónde lo debitaron o que no
 * lo debitaron, y si cubría deuda fiscal y de control se rechazan sus dos recibos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  auditoriaDelRechazo,
  prepararChequesEnCaja,
  type ChequesEnCaja,
} from './soporte/escenario-de-cheques-en-caja.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let c: ChequesEnCaja;
let e: ChequesEnCaja['e'];
let clienteId: string;
let cuentaBancariaId: string;
let sembrarCargo: ChequesEnCaja['sembrarCargo'];
let pagarConCheque: ChequesEnCaja['pagarConCheque'];
let rechazar: ChequesEnCaja['rechazar'];

beforeAll(async () => {
  c = await prepararChequesEnCaja(entorno, 'Cheques en caja');
  ({ e, clienteId, cuentaBancariaId, sembrarCargo, pagarConCheque, rechazar } = c);
});

/** Los datos de los eventos de la empresa con ese nombre. */
async function eventos(nombre: string) {
  const filas = await comoPropietario<{ datos: Record<string, unknown> }>(
    `select datos from core.registro_de_eventos where nombre = $1 and datos->>'empresaId' = $2`,
    [`cuentas-por-cobrar.${nombre}`, e.cuenta.empresaId],
  );
  return filas.map(({ datos }) => datos);
}

const saldos = async (ids: string[]) =>
  Promise.all(ids.map(async (id) => (await e.cuenta.propietario.get(`/api/${P}/documentos/${id}`)).cuerpo.saldo));

describe('rechazar un cheque recibido en caja', () => {
  it('pide decir dónde se debitó; con la cuenta registra un solo débito por los dos recibos', async () => {
    const venta = await e.vendedor.post(VENTAS, ventaDe(e, { clienteId }));
    const cargos = [await sembrarCargo('300.00', null), await sembrarCargo('50.00', venta.cuerpo.id as string)];
    const recibos = await pagarConCheque(
      [
        [cargos[0]!, '300.00'],
        [cargos[1]!, '50.00'],
      ],
      '350.00',
    );
    expect(recibos).toHaveLength(2);

    expect((await rechazar(recibos[0]!, { yaSalioDeLaCaja: true })).cuerpo.error.codigo).toBe(
      'debito_del_rechazo_sin_indicar',
    );
    const antes = Number(await saldoDe(e.cuenta.propietario, cuentaBancariaId));
    const respuesta = await rechazar(recibos[1]!, { cuentaBancariaId, yaSalioDeLaCaja: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos[0]).toContain('cubría 2 recibos');
    expect(Number(await saldoDe(e.cuenta.propietario, cuentaBancariaId))).toBe(antes - 350);
    expect(await saldos(cargos)).toEqual(['300.00', '50.00']);
    const filas = await comoPropietario<{ estado: string; debito: string }>(
      `select estado, movimiento_de_rechazo_id as debito from cuentas_por_cobrar.cobros where id = any($1)`,
      [recibos],
    );
    expect(filas.map(({ estado }) => estado)).toEqual(['rechazado', 'rechazado']);
    expect(new Set(filas.map(({ debito }) => debito)).size).toBe(1);
    const publicados = (await eventos('cobro_rechazado')).filter(({ cobroId }) => recibos.includes(cobroId as string));
    expect(publicados).toHaveLength(2);
    expect(publicados[0]).toMatchObject({
      clienteId,
      medio: 'cheque',
      ventaId: null,
      destinoDelDinero: 'banco',
      saldoAFavorCentavos: 0,
      esAnticipo: false,
    });
  });

  it('si el banco no lo debitó, se rechaza sin movimiento y el cargo vuelve a deber', async () => {
    const cargo = await sembrarCargo('40.00', null);
    const [recibo] = await pagarConCheque([[cargo, '40.00']], '40.00');

    const respuesta = await rechazar(recibo!, { sinDebitoEnElBanco: true, yaSalioDeLaCaja: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'rechazado', rechazo: { movimientoId: null } });
    expect(respuesta.cuerpo.avisos).toEqual(['No se registró ningún débito en el banco.']);
    expect(await saldos([cargo])).toEqual(['40.00']);
    const publicado = (await eventos('cobro_rechazado')).find(({ cobroId }) => cobroId === recibo);
    expect(publicado).toMatchObject({ destinoDelDinero: 'sin_identificar' });
  });
});

describe('el cheque que todavía puede estar en la caja (turno abierto)', () => {
  it('pregunta sin respuesta marcada, no admite «No» y con «Sí» rechaza sin tocar el turno', async () => {
    const cargo = await sembrarCargo('60.00', null);
    const [recibo] = await pagarConCheque([[cargo, '60.00']], '60.00');
    const cuerpo = { sinDebitoEnElBanco: true };

    const previo = await e.cuenta.propietario.get(`/api/${P}/cobros/${recibo}/rechazo`);
    expect(previo.cuerpo.preguntaPorLaCaja).toEqual({ responsable: expect.any(String) });
    expect((await rechazar(recibo!, cuerpo)).cuerpo.error.codigo).toBe('cheque_en_turno_sin_respuesta');
    const conNo = await rechazar(recibo!, { ...cuerpo, yaSalioDeLaCaja: false });
    expect(conNo.cuerpo.error.codigo).toBe('cheque_sigue_en_la_caja');

    const conSi = await rechazar(recibo!, { ...cuerpo, yaSalioDeLaCaja: true });
    expect(conSi.estado, JSON.stringify(conSi.cuerpo)).toBe(200);
    expect(await auditoriaDelRechazo(recibo!)).toMatchObject({ causa: 'rechazo', yaSalioDeLaCaja: true });
  });

  it('quien no tiene esa caja recibe la pregunta y el responsable, sin ningún monto', async () => {
    const cargo = await sembrarCargo('45.00', null);
    const [recibo] = await pagarConCheque([[cargo, '45.00']], '45.00');
    const otro = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Cobros',
      apellidos: 'Sin caja',
      permisos: [`${P}.cobros.ver`, `${P}.cobros.rechazar`],
    });

    const previo = await otro.get(`/api/${P}/cobros/${recibo}/rechazo`);

    expect(previo.estado, JSON.stringify(previo.cuerpo)).toBe(200);
    // Nada de la caja: lo que se le quedará debiendo sale del recibo, que ya puede ver.
    expect(previo.cuerpo).toEqual({
      preguntaPorLaCaja: { responsable: expect.any(String) },
      recibos: 1,
      devoluciones: [],
      deudaDespues: '45.00',
    });
  });

  it('quien rechaza sin esa caja publica el rechazo con la venta del recibo', async () => {
    const pedido = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega', anticipo: { naturaleza: 'bien' } },
        pagos: [{ medioId: e.medios.cheque, monto: '50.00', referencia: '5501', bancoDelCheque: 'Industrial' }],
      }),
    );
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const [recibo] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.cobros where venta_id = $1',
      [pedido.cuerpo.id],
    );
    const sinCaja = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Rechaza',
      apellidos: 'Sin caja',
      permisos: [`${P}.cobros.ver`, `${P}.cobros.rechazar`],
    });

    const respuesta = await sinCaja.post(`/api/${P}/cobros/${recibo!.id}/rechazar`, {
      ...{ motivo: 'Sin fondos', sinDebitoEnElBanco: true, yaSalioDeLaCaja: true },
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const publicado = (await eventos('cobro_rechazado')).find(({ cobroId }) => cobroId === recibo!.id);
    expect(publicado).toMatchObject({ ventaId: pedido.cuerpo.id });
  });

  it('el pago rechazado no se anula desde su recibo y se dice por qué', async () => {
    const cargo = await sembrarCargo('33.00', null);
    const [recibo] = await pagarConCheque([[cargo, '33.00']], '33.00');
    await rechazar(recibo!, { sinDebitoEnElBanco: true, yaSalioDeLaCaja: true });

    const datos = await e.cuenta.propietario.get(`/api/${P}/pagos/${recibo}/anulacion`);
    const anulado = await e.cuenta.propietario.post(`/api/${P}/pagos/${recibo}/anular`, {
      ...{ motivo: 'Error', autorizacionId: recibo },
    });

    expect(datos.cuerpo).toMatchObject({ impedimento: 'cheque_rechazado' });
    expect(anulado.cuerpo.error).toMatchObject({
      codigo: 'recibo_con_cheque_rechazado',
      mensaje: expect.stringContaining('fue rechazado'),
    });
  });

  it('dos cheques distintos se rechazan por separado', async () => {
    const cargos = [await sembrarCargo('21.00', null), await sembrarCargo('22.00', null)];
    const [primero] = await pagarConCheque([[cargos[0]!, '21.00']], '21.00');
    const [segundo] = await pagarConCheque([[cargos[1]!, '22.00']], '22.00');

    await rechazar(primero!, { sinDebitoEnElBanco: true, yaSalioDeLaCaja: true });

    expect(await saldos(cargos)).toEqual(['21.00', '0.00']);
    const [fila] = await comoPropietario<{ estado: string }>(
      'select estado from cuentas_por_cobrar.cobros where id = $1',
      [segundo],
    );
    expect(fila?.estado).toBe('vigente');
  });
});

describe('rechazar un cheque que perdonó una diferencia y cruzó clases', () => {
  it('anula la diferencia y el cruce, con auditoría y evento', async () => {
    const venta = await e.vendedor.post(VENTAS, ventaDe(e, { clienteId }));
    const fiscal = await sembrarCargo('101.00', null);
    const control = await sembrarCargo('50.00', venta.cuerpo.id as string);
    const cobro = await e.cuenta.propietario.post(`/api/${P}/cobros`, {
      clienteId,
      forma: 'deposito',
      medio: 'cheque',
      monto: '150.00',
      referencia: '771',
      cuentaBancariaId,
      aplicaciones: [{ cargoId: fiscal, monto: '100.00' }],
      diferenciasMenores: [{ cargoId: fiscal, monto: '1.00' }],
      claseDelSaldoAFavor: 'cobro',
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const cruce = await e.cuenta.propietario.post(`/api/${P}/cobros/${cobro.cuerpo.id}/cruzar`, {
      cargoId: control,
      monto: '50.00',
      motivo: 'Paga la venta de control',
    });
    expect(cruce.estado, JSON.stringify(cruce.cuerpo)).toBe(200);
    expect(await saldos([fiscal, control])).toEqual(['0.00', '0.00']);

    const respuesta = await rechazar(cobro.cuerpo.id as string, {});

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await saldos([fiscal, control])).toEqual(['101.00', '50.00']);
    const bajas = await comoPropietario<{ ajuste: string; cruces: string }>(
      `select (select string_agg(estado, ',') from cuentas_por_cobrar.ajustes_de_saldo where documento_id = $1) as ajuste,
              (select string_agg(distinct estado, ',') from cuentas_por_cobrar.cruces_de_saldo where empresa_id = $2) as cruces`,
      [fiscal, e.cuenta.empresaId],
    );
    expect(bajas[0]).toEqual({ ajuste: 'anulado', cruces: 'anulado' });
    const rastros = await comoPropietario<{ recurso: string }>(
      `select distinct recurso from core.auditoria where empresa_id = $1 and accion = 'anular' and recurso = any($2)`,
      [e.cuenta.empresaId, ['cuentas-por-cobrar.ajustes', 'cuentas-por-cobrar.cruces']],
    );
    expect(rastros).toHaveLength(2);
    expect(await eventos('ajuste_anulado')).toHaveLength(1);
    expect(await eventos('saldo_a_favor_desaplicado')).toHaveLength(1);
  });
});

describe('sin Bancos en la cuenta', () => {
  const bancos = () => `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/bancos`;

  it('el rechazo no habla de un débito que no podía haber', async () => {
    const cargo = await sembrarCargo('14.00', null);
    const [recibo] = await pagarConCheque([[cargo, '14.00']], '14.00');
    await fijar(e.cuenta.empresaId, 'caja = false');
    expect((await entorno.soporte.delete(bancos())).estado).toBe(200);
    await fijar(e.cuenta.empresaId, 'caja = true');

    const respuesta = await rechazar(recibo!, { yaSalioDeLaCaja: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'rechazado', rechazo: { movimientoId: null } });
    expect(respuesta.cuerpo.avisos).toEqual([]);
    await entorno.soporte.put(bancos());
  });
});

describe('turno cerrado', () => {
  it('no pregunta por la caja ni guarda en la auditoría que ya salió', async () => {
    const cargo = await sembrarCargo('12.00', null);
    const [recibo] = await pagarConCheque([[cargo, '12.00']], '12.00');
    await c.cerrarTurno(e.turnoId);

    const respuesta = await rechazar(recibo!, { sinDebitoEnElBanco: true, yaSalioDeLaCaja: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await auditoriaDelRechazo(recibo!)).not.toHaveProperty('yaSalioDeLaCaja');
  });
});
