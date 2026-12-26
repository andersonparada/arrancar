import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  P,
  VENTAS,
  autorizarVenta,
  fijarTopeDeCobroDirecto,
  prepararVentas,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let dina: ClienteApi;

const directa = (cambios: Record<string, unknown> = {}) => ventaDe(e, { cajaId: e.cajaDirectaId, ...cambios });
const conTarjeta = (referencia: string | null) => ({
  pagos: [{ medioId: e.medios.tarjeta, monto: '50.00', referencia }],
});
const alternarCaja = (encendida: boolean) =>
  comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set caja = $2 where empresa_id = $1`, [
    e.cuenta.empresaId,
    encendida,
  ]);
const conBancos = (contratado: boolean) =>
  contratado
    ? comoPropietario(
        `insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, 'bancos') on conflict do nothing`,
        [e.cuenta.cuentaId],
      )
    : comoPropietario(`delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`, [
        e.cuenta.cuentaId,
      ]);

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasCobroDirecto');
  dina = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Dina',
    apellidos: 'Directa',
    permisos: [`${P}.ventas.crear`, `${P}.ventas.ver`, `${P}.ventas.vender-control`, `${P}.ventas.vender-sin-turno`],
  });
  await alternarCaja(false);
});

afterAll(async () => {
  await conBancos(false);
  await alternarCaja(true);
});

describe('caja directa: cobro directo (§24.8-E)', () => {
  it('con Bancos contratado solo se cobra en efectivo', async () => {
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 1000);
    await conBancos(true);
    const rechazada = await dina.post(VENTAS, directa(conTarjeta('R-1')));
    const efectivo = await dina.post(VENTAS, directa());
    await conBancos(false);
    const sinBancos = await dina.post(VENTAS, directa(conTarjeta('R-2')));

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('cobro_directo_no_disponible');
    expect(efectivo.estado).toBe(201);
    expect(sinBancos.estado).toBe(201);
  });

  it('un medio que no es efectivo lleva referencia aunque el medio no la pida', async () => {
    await comoPropietario(`update cuentas_por_cobrar.medios_de_pago set pide_referencia = false where id = $1`, [
      e.medios.tarjeta,
    ]);
    const sinReferencia = await dina.post(VENTAS, directa(conTarjeta(null)));
    const conReferencia = await dina.post(VENTAS, directa(conTarjeta('R-3')));

    expect(sinReferencia.estado).toBe(400);
    expect(conReferencia.estado).toBe(201);
  });

  it('sobre el tope pide la segunda persona; con su autorización se acepta y queda en la auditoría', async () => {
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 10);
    const venta = directa();
    const sin = await dina.post(VENTAS, venta);
    const autorizacionDeCobroDirectoId = await autorizarVenta(e, {
      accion: 'cobro_directo_sobre_tope',
      cajaId: e.cajaDirectaId,
      referencia: venta.claveDeIdempotencia,
      montoEnCentavos: 5000,
      solicita: dina,
    });
    const con = await dina.post(VENTAS, { ...venta, autorizacionDeCobroDirectoId });
    const [rastro] = await comoPropietario<{ anterior: { cobroDirecto: { montoEnCentavos: number } } }>(
      `select anterior from core.auditoria where recurso = 'cuentas-por-cobrar.ventas' and registro_id = $1`,
      [con.cuerpo.id],
    );

    expect(sin.estado).toBe(422);
    expect(con.estado).toBe(201);
    expect(rastro!.anterior.cobroDirecto.montoEnCentavos).toBe(5000);
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
    const { cuerpo } = await e.cuenta.propietario.get(
      `/api/${P}/reportes/cobrado-sin-caja-ni-banco?desde=${hoy}&hasta=${hoy}`,
    );
    const autorizadas = cuerpo.contadoSinCaja.ventas.filter((venta: { autorizacion: unknown }) => venta.autorizacion);
    expect(autorizadas).toEqual([
      expect.objectContaining({ autorizacion: { autorizadoPor: expect.any(String), autoaprobada: false } }),
    ]);
  });
});
