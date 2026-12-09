/**
 * TC-5: pagar a un proveedor con tarjeta de crédito (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.6):
 * el cargo en la tarjeta con el pago como origen, la nota de débito de siempre que rechaza una tarjeta, la fecha del
 * consumo, anular y el permiso propio.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { crearTarjeta, cuerpoDeTarjeta } from './soporte/cuentas-por-pagar-tarjeta.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';
import { movimientoDe } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let tarjetaId = '';
let soloEmitir: ClienteApi;
let soloTarjeta: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxppagostarjeta');
  tarjetaId = await crearTarjeta(e);
  const cuenta = e.mundo.escenario.cuenta;
  soloEmitir = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo cheques',
    apellidos: 'Tarjeta',
    permisos: ['cuentas-por-pagar.pagos.ver', 'cuentas-por-pagar.pagos.emitir'],
  });
  soloTarjeta = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo tarjeta',
    apellidos: 'Pagos',
    permisos: ['cuentas-por-pagar.pagos.ver', 'cuentas-por-pagar.pagos.pagar-con-tarjeta'],
  });
});

const tarjeta = (proveedorId: string, aplicaciones: Array<{ cargoId: string; monto: string }>, cambios = {}) =>
  e.pagar(cuerpoDeTarjeta({ proveedorId, cuentaBancariaId: tarjetaId, aplicaciones }, cambios));

const ficha = async (id: string) => (await e.propietario().get(`/api/cuentas-por-pagar/documentos/${id}`)).cuerpo;

describe('pagar con tarjeta', () => {
  it('crea el cargo en la tarjeta con el pago como origen, sube lo que se debe y baja el saldo del cargo', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const pago = respuesta.cuerpo;
    expect(pago).toMatchObject({ forma: 'tarjeta', monto: '1120.00', posfechado: false, estado: 'vigente' });
    expect(pago.movimiento.cuentaBancariaId).toBe(tarjetaId);
    const nota = await movimientoDe(e.propietario(), pago.movimiento.id);
    expect(nota).toMatchObject({
      tipo: 'debito',
      monto: '1120.00',
      moduloDeOrigen: 'cuentas-por-pagar',
      documentoDeOrigenId: pago.id,
      conceptoNombre: 'Pago a proveedores',
    });
    expect(await saldoDe(e.propietario(), tarjetaId)).toBe('-1120.00');
    expect(await ficha(cargo)).toMatchObject({ saldo: '0.00', estadoDePago: 'pagado' });
  });

  it('un cargo de activo fijo va al concepto de inversión', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargo = await e.cargoAutorizado(proveedor, '1120.00', true);
    await e.contrasena(proveedor, [cargo]);

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const nota = await movimientoDe(e.propietario(), respuesta.cuerpo.movimiento.id);
    expect(nota.conceptoNombre).toBe('Pago a proveedores de activo fijo');
  });

  it('no descuenta la retención: la línea cubre solo su monto', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo('5600.00');
    const saldo = (await ficha(cargo)).saldo;

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: saldo }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.aplicaciones[0]).toMatchObject({ retencionDescontada: '0.00', cubre: saldo });
  });

  it('el aviso de límite de Bancos llega con el pago', async () => {
    const chica = await crearTarjeta(e, '100.00');
    const { proveedor, cargo } = await e.proveedorConCargo();

    const respuesta = await e.pagar({
      forma: 'tarjeta',
      proveedorId: proveedor.proveedorId,
      cuentaBancariaId: chica,
      aplicaciones: [{ cargoId: cargo, monto: '1120.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('pasa el límite de crédito');
  });
});

describe('la cuenta y la fecha del pago con tarjeta', () => {
  it('la nota de débito de siempre rechaza una tarjeta', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const respuesta = await e.pagar(
      e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], { cuentaBancariaId: tarjetaId }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('use_la_forma_tarjeta');
    expect(await ficha(cargo)).toMatchObject({ saldo: '1120.00' });
  });

  it('la forma tarjeta rechaza una cuenta que no es tarjeta', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], {
      cuentaBancariaId: e.cuentaBancariaId,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('cuenta_del_pago_no_es_tarjeta');
  });

  it('la fecha del consumo no es futura', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], {
      fecha: haceDias(-3),
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('fecha_de_consumo_futura');
  });

  it('la fecha es la del consumo: una anterior a hoy se respeta', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], {
      fecha: haceDias(0),
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.fecha).toBe(haceDias(0));
  });

  it('los medios de pago ofrecen las tarjetas solo si se piden, con su tipo y lo que se debe', async () => {
    const sin = await e.propietario().get('/api/cuentas-por-pagar/pagos/medios');
    const con = await e.propietario().get('/api/cuentas-por-pagar/pagos/medios?conTarjetas=true');

    const tipos = (cuerpo: { cuentas: Array<{ tipo: string }> }) => cuerpo.cuentas.map(({ tipo }) => tipo);
    expect(tipos(sin.cuerpo)).not.toContain('tarjeta_de_credito');
    expect(sin.cuerpo.cuentas[0]).toMatchObject({ tipo: 'monetaria', saldoPorPagarCentavos: null });
    expect(tipos(con.cuerpo)).toContain('tarjeta_de_credito');
    const laTarjeta = con.cuerpo.cuentas.find(
      ({ cuentaBancariaId }: { cuentaBancariaId: string }) => cuentaBancariaId === tarjetaId,
    );
    expect(laTarjeta).toMatchObject({ limiteDeCreditoCentavos: 10_000_000, chequeras: [] });
    expect(laTarjeta.saldoPorPagarCentavos).toBeGreaterThan(0);
  });
});

describe('anular un pago con tarjeta', () => {
  it('anula el cargo de la tarjeta con su inverso y devuelve el saldo al cargo', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();
    const antes = await saldoDe(e.propietario(), tarjetaId);
    const pago = (await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }])).cuerpo;

    const anulado = await e.propietario().post(`${RUTA_DE_PAGOS}/${pago.id}/anular`, { motivo: 'Se cargó por error' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
    expect(await saldoDe(e.propietario(), tarjetaId)).toBe(antes);
    expect(await ficha(cargo)).toMatchObject({ saldo: '1120.00' });
  });
});

describe('el permiso de pagar con tarjeta', () => {
  it('quien puede emitir pero no pagar con tarjeta recibe 403 con tarjeta y sí paga con cheque', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const conTarjeta = await e.pagar(
      {
        forma: 'tarjeta',
        proveedorId: proveedor.proveedorId,
        cuentaBancariaId: tarjetaId,
        aplicaciones: [{ cargoId: cargo, monto: '1120.00' }],
      },
      soloEmitir,
    );
    const conCheque = await e.pagar(
      e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }]),
      soloEmitir,
    );

    expect(conTarjeta.estado, JSON.stringify(conTarjeta.cuerpo)).toBe(403);
    expect(conCheque.estado, JSON.stringify(conCheque.cuerpo)).toBe(201);
  });

  it('quien puede pagar con tarjeta, sin emitir, paga con tarjeta y no con cheque', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();

    const conCheque = await e.pagar(
      e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }]),
      soloTarjeta,
    );
    const conTarjeta = await e.pagar(
      {
        forma: 'tarjeta',
        proveedorId: proveedor.proveedorId,
        cuentaBancariaId: tarjetaId,
        aplicaciones: [{ cargoId: cargo, monto: '1120.00' }],
      },
      soloTarjeta,
    );

    expect(conCheque.estado).toBe(403);
    expect(conTarjeta.estado, JSON.stringify(conTarjeta.cuerpo)).toBe(201);
  });
});
