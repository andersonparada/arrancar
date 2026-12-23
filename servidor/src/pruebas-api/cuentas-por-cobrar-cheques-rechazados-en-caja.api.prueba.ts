/**
 * CXC-5: un cheque recibido en caja no tiene movimiento de Bancos. Al rechazarlo se dice dónde lo debitaron o que no
 * lo debitaron, y si cubría deuda fiscal y de control se rechazan sus dos recibos.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaBancaria, saldoDe } from './soporte/escenarios-de-bancos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { P, prepararVentas, TURNOS, VENTAS, ventaDe, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';

const billetes = (...lineas: [string, number][]) =>
  lineas.map(([denominacion, cantidad]) => ({ denominacion, cantidad }));
const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let clienteId: string;
let cuentaBancariaId: string;
let correlativo = 0;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Cheques en caja', ['terceros', 'cuentas-por-cobrar', 'bancos']);
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
  ({ clienteId } = await registrarCliente(e.cuenta, 'Ferretería El Clavo', { nit: '11111119' }));
  cuentaBancariaId = await crearCuentaBancaria(e.cuenta.propietario, 'Cuenta de cheques');
});

/** Un cargo sembrado: fiscal (saldo inicial) o de control (de una venta). */
async function sembrarCargo(total: string, ventaId: string | null): Promise<string> {
  correlativo += 1;
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.documentos
       (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, venta_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
     values ($1, $9, $2, 'cargo', $3, $4, $5, $6, current_date - 10, current_date + 20, $7, $8) returning id`,
    [
      e.cuenta.empresaId,
      ventaId ? 'venta_de_control' : 'saldo_inicial',
      ventaId ? 'comprobante_interno' : 'factura',
      clienteId,
      ventaId,
      `R-${correlativo}`,
      total,
      ventaId ? null : total,
      e.cuenta.cuentaId,
    ],
  );
  return fila!.id;
}

async function pagarConCheque(cargos: Array<[string, string]>, monto: string) {
  const respuesta = await e.cuenta.propietario.post(`/api/${P}/pagos`, {
    turnoId: e.turnoId,
    clienteId,
    medioId: e.medios.cheque,
    monto,
    referencia: '8812',
    bancoDelCheque: 'Industrial',
    aplicaciones: cargos.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
    claveDeIdempotencia: randomUUID(),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return (respuesta.cuerpo.recibos as Array<{ cobroId: string }>).map(({ cobroId }) => cobroId);
}

const rechazar = (cobroId: string, cuerpo: Record<string, unknown>) =>
  e.cuenta.propietario.post(`/api/${P}/cobros/${cobroId}/rechazar`, { motivo: 'Sin fondos', ...cuerpo });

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
    expect(respuesta.cuerpo.avisos).toEqual(['No se registró ningún débito en Bancos.']);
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
    expect(previo.cuerpo).toEqual({ preguntaPorLaCaja: { responsable: expect.any(String) } });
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

describe('turno cerrado', () => {
  it('no pregunta por la caja', async () => {
    const cargo = await sembrarCargo('12.00', null);
    const [recibo] = await pagarConCheque([[cargo, '12.00']], '12.00');
    const arqueo = await e.cuenta.propietario.post(`${TURNOS}/${e.turnoId}/arqueos`, {
      clase: 'de_cierre',
      conteo: billetes(['100.00', 1]),
      motivoDeDiferencia: 'Cierre de prueba',
    });
    expect(arqueo.estado, JSON.stringify(arqueo.cuerpo)).toBe(201);
    const cierre = await e.cuenta.propietario.post(`${TURNOS}/${e.turnoId}/cerrar`);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBeLessThan(300);

    const respuesta = await rechazar(recibo!, { sinDebitoEnElBanco: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});
