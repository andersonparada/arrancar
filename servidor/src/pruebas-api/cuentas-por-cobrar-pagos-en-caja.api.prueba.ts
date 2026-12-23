import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { CAJAS, P, prepararVentas, VENTAS, ventaDe, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const PAGOS = `/api/${P}/pagos`;

let e: EscenarioDeVentas;
let cajero: ClienteApi;
let otroCajero: ClienteApi;
let clienteId: string;
let facturaId: string;
let comprobanteId: string;

/** Un cargo sembrado: la venta de control al crédito llega con VCJ-8, así que se arma desde una venta de contado. */
async function sembrarCargo(total: string, ventaId: string | null, numero: string): Promise<string> {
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
      numero,
      total,
      ventaId ? null : total,
      e.cuenta.cuentaId,
    ],
  );
  return fila!.id;
}

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Pagos en caja');
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
  ({ clienteId } = await registrarCliente(e.cuenta, 'Ferretería El Clavo', { nit: '11111119' }));
  const venta = await e.vendedor.post(VENTAS, ventaDe(e, { clienteId }));
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  facturaId = await sembrarCargo('300.00', null, '900');
  comprobanteId = await sembrarCargo('50.00', venta.cuerpo.id as string, 'CV-1');
  const nuevo = (nombres: string) =>
    crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres,
      apellidos: 'Caja',
      permisos: [`${P}.pagos.recibir`, `${P}.cajas.ver`],
    });
  cajero = await nuevo('Carmen');
  otroCajero = await nuevo('Otto');
  const { id } = (await cajero.get('/api/sesion')).cuerpo.usuario;
  const asignador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Alba',
    apellidos: 'Asigna',
    permisos: [`${P}.cajas.asignar`],
  });
  await asignador.put(`${CAJAS}/accesos/${id}`, { cajaIds: [e.cajaId] });
});

const pago = (aplicaciones: Array<[string, string]>, monto: string, cambios: Record<string, unknown> = {}) => ({
  turnoId: e.turnoId,
  clienteId,
  medioId: e.medios.efectivo,
  monto,
  aplicaciones: aplicaciones.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
  claveDeIdempotencia: randomUUID(),
  ...cambios,
});

describe('pago en caja: lo que el cajero consulta', () => {
  it('ve su turno y los medios, busca al cliente y ve lo que debe, sin permisos de cartera ni de terceros', async () => {
    const opciones = await cajero.get(`${PAGOS}/opciones`);
    expect(opciones.cuerpo.turnos).toEqual([expect.objectContaining({ turnoId: e.turnoId, caja: 'Caja uno' })]);
    expect(opciones.cuerpo.medios.map((m: { medio: string }) => m.medio)).toContain('efectivo');

    const clientes = await cajero.get(`${PAGOS}/clientes?buscar=ferreter`);
    expect(clientes.cuerpo).toEqual([{ id: clienteId, nombre: 'Ferretería El Clavo', identificador: '···1119' }]);
    expect((await cajero.get(`${PAGOS}/clientes?buscar=%25%25%25`)).cuerpo).toEqual([]);
    expect((await cajero.get(`${PAGOS}/clientes?buscar=fe`)).estado).toBe(400);

    const deuda = await cajero.get(`${PAGOS}/clientes/${clienteId}/cargos`);
    expect(deuda.cuerpo).toMatchObject({ saldo: '350.00' });
    expect(deuda.cuerpo.cargos.map((c: { clase: string }) => c.clase).sort()).toEqual(['control', 'formal']);
  });

  it('sin el permiso no se consulta ni se cobra', async () => {
    expect((await e.vendedor.get(`${PAGOS}/clientes?buscar=ferreter`)).estado).toBe(403);
    expect((await e.vendedor.post(PAGOS, pago([[facturaId, '1.00']], '1.00'))).estado).toBe(403);
  });
});

describe('pago en caja: registrar y reimprimir', () => {
  let cobroId: string;

  it('un pago mixto sale en dos recibos, entra al turno y baja la deuda; repetirlo no cobra dos veces', async () => {
    const solicitud = pago(
      [
        [facturaId, '100.00'],
        [comprobanteId, '50.00'],
      ],
      '150.00',
    );
    const respuesta = await cajero.post(PAGOS, solicitud);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.recibos).toMatchObject([
      { claseDeRecibo: 'cobro', monto: '100.00', saldoAnterior: '300.00', saldoNuevo: '200.00' },
      { claseDeRecibo: 'pago_de_control', titulo: 'Recibo de pago', saldoAnterior: '50.00', saldoNuevo: '0.00' },
    ]);
    cobroId = respuesta.cuerpo.recibos[0].cobroId;

    const repetido = await cajero.post(PAGOS, solicitud);
    expect(repetido.cuerpo.recibos).toEqual(respuesta.cuerpo.recibos);
    const movimientos = await comoPropietario<{ total: string; cuantos: string }>(
      `select sum(monto)::text as total, count(*)::text as cuantos from cuentas_por_cobrar.movimientos_de_caja
       where turno_id = $1 and tipo = 'abono_de_cartera'`,
      [e.turnoId],
    );
    expect(movimientos).toEqual([{ total: '150.00', cuantos: '2' }]);
    expect((await cajero.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo.saldo).toBe('200.00');
  });

  it('los recibos del pago y del turno solo los ve quien ve la caja', async () => {
    expect((await cajero.get(`${PAGOS}/${cobroId}/recibos`)).cuerpo).toHaveLength(2);
    expect((await cajero.get(`${PAGOS}?turnoId=${e.turnoId}`)).cuerpo).toHaveLength(2);
    expect((await otroCajero.get(`${PAGOS}/${cobroId}/recibos`)).estado).toBe(404);
    expect((await otroCajero.get(`${PAGOS}?turnoId=${e.turnoId}`)).cuerpo).toEqual([]);
    expect((await otroCajero.post(PAGOS, pago([[facturaId, '1.00']], '1.00'))).estado).toBe(404);
  });

  it('no abona más que el saldo y el movimiento no se anula desde la caja', async () => {
    const excedido = await cajero.post(PAGOS, pago([[facturaId, '500.00']], '500.00'));
    expect(excedido.cuerpo.error.codigo).toBe('aplicacion_excede_el_saldo');
    const [movimiento] = await comoPropietario<{ id: string }>(
      `select id from cuentas_por_cobrar.movimientos_de_caja where turno_id = $1 and tipo = 'abono_de_cartera' limit 1`,
      [e.turnoId],
    );
    const anular = await e.cuenta.propietario.post(`/api/${P}/movimientos/${movimiento!.id}/anular`, {
      motivo: 'x',
    });
    expect(anular.estado).toBeGreaterThanOrEqual(400);
    expect(anular.cuerpo.error.mensaje).toContain('recibo');
  });
});

const cobrosCon = async (clave: string) =>
  (
    await comoPropietario<{ cuantos: number }>(
      `select count(*)::int as cuantos from cuentas_por_cobrar.cobros c
       join cuentas_por_cobrar.movimientos_de_caja m on m.id = c.movimiento_de_caja_id
       where m.clave_de_idempotencia = $1`,
      [clave],
    )
  )[0]!.cuantos;

const anticipo = () =>
  pago([], '25.00', {
    claseDelSaldoAFavor: 'pago_de_control',
    anticipo: { naturaleza: 'servicio', fechaPactadaDePrestacion: '2099-01-31' },
  });

describe('pago en caja: reintentos y pagos a la vez (§4.7 y §25.4)', () => {
  it('dos toques de un anticipo dejan un solo cobro, los mismos recibos y ningún hueco en la numeración', async () => {
    const solicitud = anticipo();
    const [uno, dos] = await Promise.all([cajero.post(PAGOS, solicitud), cajero.post(PAGOS, solicitud)]);
    expect([uno.estado, dos.estado], JSON.stringify([uno.cuerpo, dos.cuerpo])).toEqual([201, 201]);
    expect(dos.cuerpo.recibos).toEqual(uno.cuerpo.recibos);
    expect(await cobrosCon(solicitud.claveDeIdempotencia)).toBe(1);
    const siguiente = await cajero.post(PAGOS, anticipo());
    const numeroDe = (impreso: string) => Number(impreso.split('-').at(-1));
    expect(numeroDe(siguiente.cuerpo.recibos[0].numeroImpreso)).toBe(numeroDe(uno.cuerpo.recibos[0].numeroImpreso) + 1);
  });

  it('la misma clave con otro contenido responde 409 sin revelar el pago anterior', async () => {
    const solicitud = anticipo();
    expect((await cajero.post(PAGOS, solicitud)).estado).toBe(201);
    const otra = await cajero.post(PAGOS, { ...solicitud, monto: '26.00' });
    expect(otra.estado).toBe(409);
    expect(otra.cuerpo.error).toMatchObject({
      codigo: 'clave_de_idempotencia_reutilizada',
      mensaje: 'Este pago ya se registró con otros datos. Revise los pagos del turno antes de cobrar de nuevo',
    });
    expect(otra.cuerpo).not.toHaveProperty('recibos');
  });

  it('dos pagos a la vez al mismo cargo: el segundo se rechaza por el saldo', async () => {
    const cargoId = await sembrarCargo('40.00', null, '901');
    const cobrar = () => cajero.post(PAGOS, pago([[cargoId, '40.00']], '40.00'));
    const respuestas = await Promise.all([cobrar(), cobrar()]);
    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 400]);
    const rechazada = respuestas.find(({ estado }) => estado === 400)!;
    expect(rechazada.cuerpo.error.codigo).toBe('aplicacion_excede_el_saldo');
  });

  it('un pago con dos recibos cruzado con una venta no se interbloquea', async () => {
    for (let vuelta = 0; vuelta < 3; vuelta += 1) {
      const venta = await e.vendedor.post(VENTAS, ventaDe(e, { clienteId }));
      const formal = await sembrarCargo('10.00', null, `91${vuelta}`);
      const control = await sembrarCargo('10.00', venta.cuerpo.id as string, `CV-9${vuelta}`);
      const lineas: Array<[string, string]> = [
        [formal, '10.00'],
        [control, '10.00'],
      ];
      const [cobrado, vendido] = await Promise.all([
        cajero.post(PAGOS, pago(lineas, '20.00')),
        e.vendedor.post(VENTAS, ventaDe(e)),
      ]);
      expect([cobrado.estado, vendido.estado], JSON.stringify([cobrado.cuerpo, vendido.cuerpo])).toEqual([201, 201]);
    }
  });

  it('las opciones proponen la clase de las formas de venta activas', async () => {
    expect((await cajero.get(`${PAGOS}/opciones`)).cuerpo.claseSugerida).toBe('pago_de_control');
  });
});

describe('pago en caja: límite de consultas (§24.8-N.2)', () => {
  it('al pasarse varias veces deja una sola entrada de auditoría, sin datos de clientes', async () => {
    const respuestas = [];
    for (let i = 0; i < 64; i += 1) respuestas.push(await otroCajero.get(`${PAGOS}/clientes?buscar=ferreter`));
    expect(respuestas.filter(({ estado }) => estado === 429).length).toBeGreaterThanOrEqual(4);
    const entradas = await comoPropietario<{ accion: string; anterior: unknown; motivo: string | null }>(
      `select accion, anterior, motivo from core.auditoria
       where recurso = 'cuentas-por-cobrar.consultas-de-clientes' and empresa_id = $1`,
      [e.cuenta.empresaId],
    );
    expect(entradas).toEqual([
      {
        accion: 'limite_superado',
        anterior: { consulta: 'buscar-clientes', limite: 60, ventana: '1 minuto' },
        motivo: null,
      },
    ]);
  });
});
