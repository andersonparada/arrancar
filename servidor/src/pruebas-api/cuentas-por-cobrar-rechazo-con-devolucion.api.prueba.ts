/**
 * CXC-5d: el cheque se rechaza cuando lo que sobraba ya se le devolvió al cliente. La devolución sigue vigente y nace un
 * cargo por lo devuelto, que no es una venta.
 */
import { numeroConAnio } from '../modulos/core/compartido/dominio/numero-con-anio.js';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { EscenarioDeDevuelto, haceDias } from './soporte/escenario-de-devuelto.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let d: EscenarioDeDevuelto;

beforeAll(async () => {
  d = await EscenarioDeDevuelto.preparar(entorno, 'cxcdevuelto');
});
beforeEach(() => d.conClienteNuevo());

const bancos = () => saldoDe(d.api, d.e.cuentaBancariaId);
const castigar = (cargoId: string, monto: string) =>
  d.api.post(`${RUTA}/castigos`, {
    cargoId,
    monto,
    causa: 'gestion_agotada',
    motivo: 'No contesta',
    respaldo: 'Tres cartas',
  });

describe('rechazar un cheque del que ya se devolvió lo que sobró', () => {
  it('el cliente debe los Q12,000.00, con un cargo por lo devuelto, y la devolución no se toca', async () => {
    const factura = await d.factura();
    const cobro = await d.cheque('12000.00', [[factura.id, '10000.00']]);
    const devolucion = await d.devuelto(cobro.id, '2000.00');
    const antes = Number(await bancos());
    const preparacion = (await d.api.get(`${RUTA}/cobros/${cobro.id}/rechazo`)).cuerpo;
    expect(preparacion).toMatchObject({
      devoluciones: [{ monto: '2000.00', medio: 'nota_de_debito', fecha: haceDias(15) }],
      deudaDespues: '12000.00',
    });

    const rechazo = await d.rechazar(cobro.id, { fecha: haceDias(10) });

    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
    const [cargo] = await d.cargos();
    expect(cargo).toMatchObject({
      tipo: 'devolucion_por_cobrar',
      total: '2000.00',
      saldo: '2000.00',
      fechaEmision: haceDias(10),
      vencimiento: haceDias(10),
      reciboDeOrigen: cobro.numeroImpreso,
    });
    expect(rechazo.cuerpo.avisos[0]).toBe(
      `El cliente debe además Q2000.00 que ya se le habían devuelto: Dinero devuelto ${numeroConAnio(devolucion.numero, devolucion.anioDeNumero, '/')} (recibo ${cobro.numeroImpreso}).`,
    );
    expect(Number(await bancos())).toBe(antes - 12000);
    expect((await d.api.get(`${RUTA}/devoluciones/${devolucion.id}`)).cuerpo).toMatchObject({ estado: 'vigente' });
    expect((await d.e.documento(cargo!.id)).loDevuelto).toMatchObject({
      cobroId: cobro.id,
      cheque: '5521',
      devolucionId: devolucion.id,
    });
    expect((await d.e.documento(factura.id)).saldo).toBe('10000.00');

    expect((await d.rechazar(cobro.id)).cuerpo.error.codigo).toBe('cobro_no_vigente');
    expect(await d.cargos()).toHaveLength(1);
    const [evento] = await d.eventos('cobro_rechazado');
    expect(evento).toMatchObject({
      saldoAFavorCentavos: 200_000,
      devoluciones: [{ devolucionId: devolucion.id, cargoId: cargo!.id, fecha: haceDias(10), montoCentavos: 200_000 }],
    });
  });

  it('una devolución anulada antes de registrar el rechazo con fecha anterior cuadra en cada corte', async () => {
    const factura = await d.factura();
    const cobro = await d.cheque('12000.00', [[factura.id, '10000.00']]);
    const devolucion = await d.devuelto(cobro.id, '2000.00');
    expect((await d.anularDevolucion(devolucion.id)).estado).toBe(200);

    expect((await d.rechazar(cobro.id, { fecha: haceDias(10) })).estado).toBe(200);

    expect(await d.cargos()).toEqual([]);
    expect(await d.deudaAl(haceDias(11))).toBe('0.00');
    expect(await d.deudaAl(haceDias(9))).toBe('10000.00');
    expect(await d.deudaAl(haceDias(0))).toBe('10000.00');
  });

  it('anular la devolución anula su cargo, con auditoría y evento', async () => {
    const { cargo, devolucion } = await d.rechazado();

    const anulada = await d.anularDevolucion(devolucion.id);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await d.cargos())[0]).toMatchObject({ estado: 'anulado' });
    expect(await d.deudaAl(haceDias(0))).toBe('10000.00');
    expect(await d.deudaAl(haceDias(1))).toBe('12000.00');
    const [evento] = await d.eventos('devolucion_anulada');
    expect(evento?.cargosAnulados).toEqual([{ cargoId: cargo.id, montoCentavos: 200_000 }]);
    const auditoria = await comoPropietario(
      `select 1 from core.auditoria where recurso = 'cuentas-por-cobrar.documentos' and registro_id = $1
       and accion = 'anular'`,
      [cargo.id],
    );
    expect(auditoria).toHaveLength(1);
  });

  it('no anula la devolución si lo devuelto ya tiene un cobro: nada cambia, tampoco en Bancos', async () => {
    const { cargo, devolucion } = await d.rechazado();
    const pago = await d.cheque('500.00', [[cargo.id, '500.00']], { fecha: haceDias(3), referencia: '7001' });
    const antes = await bancos();

    const anulada = await d.anularDevolucion(devolucion.id);

    expect(anulada.cuerpo.error).toMatchObject({
      codigo: 'devolucion_con_cargo_movido',
      mensaje: `Lo devuelto ya tiene movimientos: recibo ${pago.numeroImpreso}. Anúlelos primero.`,
    });
    expect(await bancos()).toBe(antes);
    expect((await d.cargos())[0]).toMatchObject({ estado: 'vigente', saldo: '1500.00' });

    expect((await d.rechazar(pago.id)).estado).toBe(200);
    expect(await d.saldoDelCargo(cargo.id)).toBe('2000.00');
    expect(await d.cargos()).toHaveLength(1);
  });

  it('un cheque de dos clases devuelto de los dos da un cargo por clase', async () => {
    const factura = await d.factura('100.00');
    const formal = await d.cheque('150.00', [[factura.id, '100.00']]);
    const control = await d.cheque('50.00', [], {
      claseDelSaldoAFavor: 'pago_de_control',
      anticipo: { naturaleza: 'bien' },
    });
    await comoPropietario('update cuentas_por_cobrar.cobros set grupo_de_pago_id = $1 where id in ($1, $2)', [
      formal.id,
      control.id,
    ]);
    await d.devuelto(formal.id, '50.00');
    await d.devuelto(control.id, '50.00');

    expect((await d.rechazar(formal.id)).estado).toBe(200);

    const cargos = await d.cargos();
    expect(cargos.map(({ tipo }) => tipo).sort()).toEqual([
      'devolucion_por_cobrar',
      'devolucion_por_cobrar_de_control',
    ]);
  });

  it('no admite notas, y un anticipo de servicio aplicado a él sigue pendiente de factura', async () => {
    const { cargo } = await d.rechazado();
    const anticipo = await d.e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '2000.00',
      cuentaBancariaId: d.e.cuentaBancariaId,
      aplicaciones: [],
      claseDelSaldoAFavor: 'cobro',
      anticipo: { naturaleza: 'servicio', fechaPactadaDePrestacion: haceDias(2) },
    });
    expect(anticipo.estado, JSON.stringify(anticipo.cuerpo)).toBe(201);
    const aplicado = await d.api.post(`${RUTA}/cobros/${anticipo.cuerpo.id}/aplicar`, {
      aplicaciones: [{ cargoId: cargo.id, monto: '2000.00' }],
    });
    expect(aplicado.estado, JSON.stringify(aplicado.cuerpo)).toBeLessThan(300);

    const reporte = await d.reporte('anticipos-de-servicio-vencidos');
    expect(reporte.filas).toEqual([expect.objectContaining({ clienteId: d.e.clienteId, sinFactura: '2000.00' })]);
  });

  it('su castigo no se propone como deducible y el evento dice el tipo', async () => {
    const { cargo } = await d.rechazado();
    const propuesta = (await d.api.get(`${RUTA}/castigos/propuesta?cargoId=${cargo.id}`)).cuerpo;
    expect(propuesta.avisoDeIsr).toBeNull();
    expect(propuesta.avisos).toEqual([expect.stringMatching(/^Es dinero que se le devolvió al cliente, no una venta/)]);

    const castigo = await castigar(cargo.id, '2000.00');

    expect(castigo.estado, JSON.stringify(castigo.cuerpo)).toBe(201);
    expect(castigo.cuerpo.documento).toContain('Dinero devuelto');
    const [evento] = await d.eventos('castigo_registrado');
    expect(evento).toMatchObject({ tipoDelCargo: 'devolucion_por_cobrar' });
  });

  it('la base no liga un cargo a la línea de otro cliente ni deja un origen sin su línea', async () => {
    const { cargo } = await d.rechazado();
    const sinLinea = comoPropietario(
      'update cuentas_por_cobrar.documentos set devolucion_de_saldo_id = null where id = $1',
      [cargo.id],
    );
    await expect(sinLinea).rejects.toThrow('documentos_devolucion_segun_origen');
    const deOtroTipo = comoPropietario(`update cuentas_por_cobrar.documentos set tipo = 'factura' where id = $1`, [
      cargo.id,
    ]);
    await expect(deOtroTipo).rejects.toThrow('documentos_tipo_de_cheque_rechazado');
  });

  it('con la cartera apagada no se rechaza ni se anula la devolución, sin dejar rastro', async () => {
    const factura = await d.factura('100.00');
    const cobro = await d.cheque('150.00', [[factura.id, '100.00']]);
    const devolucion = await d.devuelto(cobro.id, '50.00');
    const { empresaId } = d.e.escenario.cuenta;
    const cartera = (encendida: boolean) =>
      comoPropietario(
        'update cuentas_por_cobrar.funciones_de_empresa set cartera = $2, credito = $2 where empresa_id = $1',
        [empresaId, encendida],
      );
    await cartera(false);
    expect((await d.rechazar(cobro.id)).estado).toBeGreaterThanOrEqual(400);
    expect((await d.anularDevolucion(devolucion.id)).estado).toBeGreaterThanOrEqual(400);
    expect(await d.cargos()).toEqual([]);
    await cartera(true);

    expect((await d.rechazar(cobro.id)).estado).toBe(200);
    expect(await d.cargos()).toHaveLength(1);
  });

  it('rechazar y anular la devolución a la vez termina bien en cualquier orden', async () => {
    const factura = await d.factura();
    const cobro = await d.cheque('12000.00', [[factura.id, '10000.00']]);
    const devolucion = await d.devuelto(cobro.id, '2000.00');

    const [rechazo, anulacion] = await Promise.all([d.rechazar(cobro.id), d.anularDevolucion(devolucion.id)]);

    expect([rechazo.estado, anulacion.estado]).toEqual([200, 200]);
    expect(await d.deudaAl(haceDias(0))).toBe('10000.00');
  });

  it('rechazar y registrar una devolución a la vez: o nace su cargo o se niega', async () => {
    const factura = await d.factura();
    const cobro = await d.cheque('12000.00', [[factura.id, '10000.00']]);

    const [rechazo, devolucion] = await Promise.all([d.rechazar(cobro.id), d.devolver(cobro.id, '2000.00')]);

    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
    const entro = devolucion.estado === 201;
    expect(await d.cargos()).toHaveLength(entro ? 1 : 0);
    expect(await d.deudaAl(haceDias(0))).toBe(entro ? '12000.00' : '10000.00');
  });

  it('cobrar el cargo y anular la devolución a la vez: gana uno', async () => {
    const { cargo, devolucion } = await d.rechazado();

    const [pago, anulacion] = await Promise.all([
      d.e.cobrar({
        forma: 'deposito',
        medio: 'transferencia',
        monto: '2000.00',
        cuentaBancariaId: d.e.cuentaBancariaId,
        aplicaciones: [{ cargoId: cargo.id, monto: '2000.00' }],
      }),
      d.anularDevolucion(devolucion.id),
    ]);

    expect([pago.estado === 201, anulacion.estado === 200].filter(Boolean)).toHaveLength(1);
  });
});
