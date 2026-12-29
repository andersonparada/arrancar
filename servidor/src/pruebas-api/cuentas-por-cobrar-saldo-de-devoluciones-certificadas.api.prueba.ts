/**
 * FEL-C11: por dónde puede salir el saldo que deja una devolución de una venta certificada, y a nombre de quién queda.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { anularDevolucion } from './ventas-con-devolucion.soporte.js';
import { conCertificador, usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import { vencer } from './ventas-devolver-certificada.soporte.js';
import { abrirTurno, cerrarTurno, vender as venderDeControl } from './ventas-vcj8.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const devoluciones = usarDevolucionesCertificadas(entorno);
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await devoluciones.preparar('saldocertificada');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = devoluciones.motorNuevo();
});

const { vender, aNit, deTres, pedido, devolver } = devoluciones;

const DEVOLUCIONES_DE_SALDO = `/api/${P}/devoluciones`;

/** El saldo que quiere salir como dinero, por transferencia (la caja está encendida y no hay Bancos). */
const sacarSaldo = (clienteId: string, abonoId: string, cambios: Record<string, unknown> = {}) => ({
  ...{ clienteId, motivo: 'Pide su dinero', medio: 'transferencia', referencia: 'TR-1', recibidoPor: 'Juan' },
  origenes: [{ abonoId, monto: '112.00' }],
  ...cambios,
});

const aOtraCompra = async (abonoId: string, cargoDe: string) => {
  const [cargo] = await comoPropietario<{ id: string }>(
    'select cargo_id as id from cuentas_por_cobrar.ventas where id = $1',
    [cargoDe],
  );
  return e.dueno.post(`/api/${P}/abonos/${abonoId}/aplicar`, {
    aplicaciones: [{ cargoId: cargo!.id, monto: '50.00' }],
  });
};

/** Lo de una devolución fuera de plazo es de control: se aplica a otra compra sin factura. */
const compraDeControl = async () =>
  (
    await venderDeControl(e, {
      ...{ motivoDeControl: 'pendiente_de_fel', clienteId: e.clienteId, condicion: 'credito', pagos: [] },
      lineas: [{ productoId: e.maizId, cantidad: '1' }],
    })
  ).id as string;

const compraFacturada = async () => (await vender({ clienteId: e.clienteId, condicion: 'credito', pagos: [] })).id;

describe('el saldo que deja una devolución certificada', () => {
  it('el de una devolución fuera de plazo no sale como dinero sin su permiso ni sin otra persona', async () => {
    const { id, lineaId } = await deTres();
    await vencer(id);
    const aFavor = { destino: 'a_favor', clienteDelSaldoId: e.clienteId };
    expect((await devolver(id, pedido(lineaId, '1', aFavor))).estado).toBe(200);
    const [abono] = await comoPropietario<{ id: string }>(
      `select d.id from cuentas_por_cobrar.documentos d
         join cuentas_por_cobrar.devoluciones_de_venta v on v.id = d.devolucion_de_venta_id where v.venta_id = $1`,
      [id],
    );
    const cuerpo = sacarSaldo(e.clienteId, abono!.id);
    const sinPermiso = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Petra',
      apellidos: 'Lopez',
      permisos: ['cuentas-por-cobrar.devoluciones.crear'],
    });

    const sola = await sinPermiso.post(DEVOLUCIONES_DE_SALDO, cuerpo);
    const conPermiso = await e.dueno.post(DEVOLUCIONES_DE_SALDO, cuerpo);
    const aplicado = await aOtraCompra(abono!.id, await compraDeControl());

    expect(sola.cuerpo.error, JSON.stringify(sola.cuerpo)).toMatchObject({
      codigo: 'dinero_fuera_de_plazo_sin_permiso',
    });
    expect(conPermiso.cuerpo.error, JSON.stringify(conPermiso.cuerpo)).toMatchObject({
      codigo: 'devolucion_directa_sin_segunda_persona',
    });
    expect(aplicado.estado, JSON.stringify(aplicado.cuerpo)).toBeLessThan(300);
  });

  it('con su permiso y la autorización de otra persona sí sale, y quien autoriza lee de dónde viene', async () => {
    const { id, lineaId } = await deTres();
    await vencer(id);
    const aFavor = { destino: 'a_favor', clienteDelSaldoId: e.clienteId };
    expect((await devolver(id, pedido(lineaId, '1', aFavor))).estado).toBe(200);
    const [abono] = await comoPropietario<{ id: string }>(
      `select d.id from cuentas_por_cobrar.documentos d
         join cuentas_por_cobrar.devoluciones_de_venta v on v.id = d.devolucion_de_venta_id where v.venta_id = $1`,
      [id],
    );
    const cuerpo = sacarSaldo(e.clienteId, abono!.id);
    const caja = await e.dueno.get(`/api/${P}/autorizaciones/caja`);
    const sinAutorizar = await e.dueno.post(DEVOLUCIONES_DE_SALDO, cuerpo);
    const otra = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Olga',
      apellidos: 'Mendez',
      permisos: ['cuentas-por-cobrar.devoluciones.crear'],
    });
    const autorizacion = await e.dueno.post(`/api/${P}/autorizaciones`, {
      ...{ cajaId: caja.cuerpo.cajaId, accion: 'devolver_saldo_directo', devolucion: cuerpo },
      ...{ usuario: (await otra.get('/api/sesion')).cuerpo.usuario.usuario, contrasena: CONTRASENA_DE_PRUEBA },
    });

    const salio = await e.dueno.post(DEVOLUCIONES_DE_SALDO, {
      ...cuerpo,
      autorizacionId: autorizacion.cuerpo.autorizacionId,
    });

    expect(sinAutorizar.cuerpo.error.detalles.resumen).toContain('la factura y el IVA no cambian');
    expect(salio.estado, JSON.stringify([autorizacion.cuerpo, salio.cuerpo])).toBe(201);
  });

  it('el de una nota sin terminar está reservado: ni se devuelve ni se aplica a otra compra', async () => {
    const { id, lineaId } = await aNit();
    expect((await devolver(id, pedido(lineaId, '3'))).estado).toBe(200);
    await cerrarTurno(e.turnoId);
    await trabajar(motor);
    e.turnoId = await abrirTurno(e, '2000.00');
    const [abono] = await comoPropietario<{ id: string }>(
      `select d.id from cuentas_por_cobrar.documentos d
         join cuentas_por_cobrar.certificaciones_fel c on c.documento_de_libro_id = d.documento_id
         join cuentas_por_cobrar.tramites_fel t on t.certificacion_id = c.id
        where t.venta_id = $1 and d.clase = 'abono'`,
      [id],
    );

    const devuelto = await e.dueno.post(DEVOLUCIONES_DE_SALDO, sacarSaldo(e.clienteId, abono!.id));
    const aplicado = await aOtraCompra(abono!.id, await compraFacturada());

    expect(devuelto.cuerpo.error.codigo).toBe('nota_por_completar');
    expect(aplicado.cuerpo.error.codigo, JSON.stringify(aplicado.cuerpo)).toBe('nota_por_completar');
    expect((await devolver(id, pedido(lineaId, '3'))).cuerpo.estado).toBe('registrada');
  });
});

describe('el saldo a favor nunca queda a nombre de una ficha genérica', () => {
  let fichaGenerica: Promise<string> | null = null;
  const generica = () =>
    (fichaGenerica ??= registrarCliente(e.cuenta, 'Consumidor final', { nit: 'CF' }).then(
      ({ clienteId }) => clienteId,
    ));

  it('no admite escogerla para una venta sin cliente', async () => {
    const { id, lineaId } = await deTres();
    await vencer(id);
    const aElla = { destino: 'a_favor', clienteDelSaldoId: await generica() };

    const respuesta = await e.dueno.post(conCertificador(id), pedido(lineaId, '1', aElla));

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('cliente_del_saldo_requerido');
  });

  it('si la venta es de ella, pide otra ficha y el saldo queda a nombre de la persona', async () => {
    const { id, lineaId } = await vender({ clienteId: await generica() });
    await vencer(id);
    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;

    const sinOtra = await e.dueno.post(conCertificador(id), pedido(lineaId, '1', { destino: 'a_favor' }));
    const aPersona = { destino: 'a_favor', clienteDelSaldoId: e.clienteId };
    const conOtra = await devolver(id, pedido(lineaId, '1', aPersona));

    expect(datos.certificador).toMatchObject({ camino: 'extemporanea', sinCliente: true });
    expect(datos.destinosPosibles).toEqual(['entregar', 'a_favor']);
    expect(sinOtra.cuerpo.error.codigo).toBe('cliente_del_saldo_requerido');
    expect(conOtra.cuerpo, JSON.stringify(conOtra.cuerpo)).toMatchObject({
      estado: 'por_regularizar',
      devolucion: { aFavor: '112.00' },
    });
    const abonos = await comoPropietario<{ cliente_id: string }>(
      `select d.cliente_id from cuentas_por_cobrar.documentos d
         join cuentas_por_cobrar.devoluciones_de_venta v on v.id = d.devolucion_de_venta_id where v.venta_id = $1`,
      [id],
    );
    expect(abonos).toEqual([{ cliente_id: e.clienteId }]);
    const anulada = await anularDevolucion(e, conOtra.cuerpo.devolucion, { quien: e.dueno });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });
});

describe('lo que se avisa antes de pedir la nota', () => {
  it('una factura de hace más de dos meses avisa del plazo al abrir la devolución', async () => {
    const { id } = await aNit();
    const avisos = async () => (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo.certificador.avisos;
    expect(await avisos()).toEqual([]);

    await comoPropietario(
      `update libro_de_ventas.documentos d
          set fecha_emision = (d.fecha_emision - interval '3 months')::date,
              periodo = date_trunc('month', d.fecha_emision - interval '3 months')::date
         from cuentas_por_cobrar.ventas v
         join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
        where v.id = $1 and d.id = c.documento_de_libro_id`,
      [id],
    );

    expect((await avisos()).join(' ')).toMatch(/mes/);
  });
});
