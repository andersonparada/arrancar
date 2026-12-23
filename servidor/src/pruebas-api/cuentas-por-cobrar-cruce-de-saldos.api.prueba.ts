/** CXC-4: el cruce entre clases que sí procede: un recibo corriente paga el documento de una venta de control. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDeAnulacionDeCobro } from '../modulos/cuentas-por-cobrar/dominio/devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  P,
  VENTAS,
  fijarTopeDeCobroDirecto,
  prepararVentas,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const RUTA = `/api/${P}`;
let e: EscenarioDeVentas;
let clienteId: string;
let cargoId: string;

/** El cargo de una venta de control a crédito (lo crea VCJ-8): se siembra como el dueño de la base. */
async function sembrarCargoDeControl(ventaId: string): Promise<string> {
  const id = randomUUID();
  await comoPropietario(
    `insert into cuentas_por_cobrar.documentos
       (id, empresa_id, cuenta_id, origen, venta_id, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total)
     values ($1, $2, $3, 'venta_de_control', $4, 'cargo', 'comprobante_interno', $5, 'CV-1', $6, $6, 50)`,
    [id, e.cuenta.empresaId, e.cuenta.cuentaId, ventaId, clienteId, HOY],
  );
  return id;
}

beforeAll(async () => {
  e = await prepararVentas(entorno, 'CruceDeSaldos');
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set caja = false where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 1000);
  clienteId = (await registrarCliente(e.cuenta, 'Cliente del cruce')).clienteId;
  const venta = await e.cuenta.propietario.post(VENTAS, ventaDe(e, { cajaId: e.cajaDirectaId, clienteId }));
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const [fila] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.ventas where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  cargoId = await sembrarCargoDeControl(fila!.id);
});

const propietario = () => e.cuenta.propietario;
const saldo = async () => (await propietario().get(`${RUTA}/documentos/${cargoId}`)).cuerpo.saldo;

const aplicacionesVigentes = () =>
  comoPropietario<{ id: string; estado: string }>(
    `select a.id, c.estado from cuentas_por_cobrar.aplicaciones_de_cobros a
     join cuentas_por_cobrar.cruces_de_saldo c on c.id = a.cruce_id where a.empresa_id = $1 and a.vigente`,
    [e.cuenta.empresaId],
  );

/** La autorización la emite VCJ-3b; aquí se siembra como el dueño de la base. */
async function autorizarAnulacion(cobroId: string): Promise<string> {
  const [yo] = await comoPropietario<{ id: string }>(
    'select creado_por as id from cuentas_por_cobrar.cobros where id = $1',
    [cobroId],
  );
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.autorizaciones_de_caja
       (empresa_id, caja_id, accion, hash_de_operacion, solicitada_por, autorizada_por, autoaprobada, expira_en)
     values ($1, $2, 'anular_cobro_directo', $3, $4, $5, false, now() + interval '2 minutes') returning id`,
    [e.cuenta.empresaId, e.cajaDirectaId, hashDeAnulacionDeCobro(cobroId), yo!.id, e.encargadoId],
  );
  return fila!.id;
}

describe('cruzar un recibo con un documento de control', () => {
  it('crea el cruce y baja el saldo; quitarlo o anular el cobro lo deshace', async () => {
    const cobro = await propietario().post(`${RUTA}/cobros`, {
      clienteId,
      forma: 'directo',
      medio: 'efectivo',
      monto: '50.00',
      anticipo: { naturaleza: 'bien' },
      claseDelSaldoAFavor: 'cobro',
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const recibo = async () => (await propietario().get(`${RUTA}/cobros/${cobro.cuerpo.id}/recibo`)).cuerpo;
    const entregado = await recibo();
    expect(entregado).toMatchObject({ claseDeRecibo: 'cobro', aplicaciones: [], esAnticipo: true });
    const cruzar = () =>
      propietario().post(`${RUTA}/cobros/${cobro.cuerpo.id}/cruzar`, {
        cargoId,
        monto: '50.00',
        motivo: 'Paga la venta de control',
      });
    const cruce = await cruzar();
    expect(cruce.estado, JSON.stringify(cruce.cuerpo)).toBe(200);
    expect(await saldo()).toBe('0.00');
    expect(await recibo(), 'el recibo de cobro entregado no pasa a citar la venta de control').toEqual(entregado);

    const [cruzada] = await aplicacionesVigentes();
    expect(cruzada).toMatchObject({ estado: 'vigente' });
    const quitar = `${RUTA}/aplicaciones-de-cobros/${cruzada!.id}/quitar`;
    expect((await propietario().post(quitar, { motivo: 'Era de otra venta' })).estado).toBe(204);
    expect(await saldo()).toBe('50.00');

    expect((await cruzar()).estado).toBe(200);
    const anulado = await propietario().post(`${RUTA}/cobros/${cobro.cuerpo.id}/anular`, {
      motivo: 'Error',
      autorizacionId: await autorizarAnulacion(cobro.cuerpo.id),
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldo()).toBe('50.00');
    expect(await recibo()).toEqual({ ...entregado, estado: 'anulado' });
    const cruces = await comoPropietario<{ estado: string }>(
      'select estado from cuentas_por_cobrar.cruces_de_saldo where empresa_id = $1',
      [e.cuenta.empresaId],
    );
    expect(cruces.map(({ estado }) => estado)).toEqual(['anulado', 'anulado']);
  });
});
