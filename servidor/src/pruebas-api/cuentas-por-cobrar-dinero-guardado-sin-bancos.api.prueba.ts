/** Las cifras de la «Empresa A» de CXC-DG (apartado 12): sin Bancos, qué baja al anular según con qué se regresó. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { hashDeAnulacionDeCobro } from '../modulos/cuentas-por-cobrar/dominio/devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularSinCaja,
  COBROS,
  contado,
  guardadoAl,
  prepararGuardado,
  reciboDirecto,
  reporte,
  sinDepositar,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { rellenarDeNuevo } from './soporte/relleno-de-migracion.js';
import { AUTORIZACIONES, P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
type Venta = { id: string; total: string };
const ventas: Record<string, Venta> = {};
let rc41: string;
let rc42: string;

const ir = (fecha: string) => viajarA(fecha, [e.dueno, e.autoriza.cliente]);
const cheque = (referencia: string) => ({ medioId: e.medios.cheque, referencia, bancoDelCheque: 'Banrural' });

async function devolverDeRc41(): Promise<void> {
  const devolucion = {
    ...{ clienteId: e.clienteId, motivo: 'Sobró', medio: 'efectivo', recibidoPor: 'Juan' },
    origenes: [{ cobroId: rc41, monto: '200.00' }],
  };
  const autorizacion = await e.dueno.post(AUTORIZACIONES, {
    ...{ cajaId: e.cajaDirectaId, accion: 'devolver_saldo_directo', usuario: e.autoriza.usuario },
    ...{ contrasena: CONTRASENA_DE_PRUEBA, devolucion },
  });
  expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
  const { autorizacionId } = autorizacion.cuerpo;
  const respuesta = await e.dueno.post(`/api/${P}/devoluciones`, { ...devolucion, autorizacionId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

/** La anulación de un recibo directo pide segunda persona; aquí se siembra como el dueño de la base. */
async function anularRc42(): Promise<void> {
  const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
    e.usuarioDelDueno,
  ]);
  const [autorizacion] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.autorizaciones_de_caja
       (empresa_id, caja_id, accion, hash_de_operacion, solicitada_por, autorizada_por, autoaprobada, expira_en)
     values ($1, $2, 'anular_cobro_directo', $3, $4, $5, false, now() + interval '2 minutes') returning id`,
    [e.cuenta.empresaId, e.cajaDirectaId, hashDeAnulacionDeCobro(rc42), usuario!.id, e.autoriza.id],
  );
  const respuesta = await e.dueno.post(`${COBROS}/${rc42}/anular`, {
    motivo: 'Error',
    autorizacionId: autorizacion!.id,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'GuardadoSinBancos',
    modulos: ['terceros', 'cuentas-por-cobrar'],
    desde: '2026-12-01',
  });
  await ir('2026-12-05');
  rc41 = await reciboDirecto(e, '1000.00');
  await ir('2026-12-10');
  rc42 = await reciboDirecto(e, '600.00', { medio: 'cheque', referencia: '1201', bancoDelCheque: 'BI' });
  await ir('2026-12-11');
  await reciboDirecto(e, '500.00', { medio: 'transferencia', referencia: 'T-1' });
  await ir('2026-12-12');
  ventas.cv1 = await contado(e, 350);
  await ir('2026-12-14');
  ventas.cv2 = await contado(e, 240, cheque('778'));
  await ir('2026-12-15');
  ventas.cv3 = await contado(e, 100, { medioId: e.medios.tarjeta, referencia: 'V-1' });
  await ir('2026-12-18');
  await devolverDeRc41();
});

afterAll(() => {
  vi.useRealTimers();
});

const saldos = (efectivo: string, cheques: string) => ({ efectivo, cheques });

describe('empresa A: el saldo en cada corte', () => {
  it('suma recibos y ventas, y anular un recibo en enero no cambia diciembre', async () => {
    await ir('2026-12-31');
    expect(await guardadoAl(e, '2026-12-31')).toEqual(saldos('1150.00', '840.00'));
    await ir('2027-01-07');
    expect(await guardadoAl(e, '2027-01-07')).toEqual(saldos('1150.00', '840.00'));
    await ir('2027-01-08');
    await anularRc42();

    expect(await guardadoAl(e, '2027-01-08')).toEqual(saldos('1150.00', '240.00'));
    expect((await reporte(e, '2026-12-01', '2026-12-31')).valoresPorDepositar).toBe('1990.00');
  });
});

describe('empresa A: con qué se regresó el dinero', () => {
  const HOY = '2027-01-10';
  const hoy = () => guardadoAl(e, HOY);

  it('cada medio baja lo suyo y el corte de diciembre no cambia', async () => {
    await ir(HOY);
    ventas.cv6 = await contado(e, 100);
    ventas.cv7 = await contado(e, 50, cheque('779'));
    expect(await hoy()).toEqual(saldos('1250.00', '290.00'));

    await anularSinCaja(e, { venta: ventas.cv6, devueltoCon: 'transferencia' });
    expect(await hoy()).toEqual(saldos('1250.00', '290.00'));
    await anularSinCaja(e, { venta: ventas.cv7, devueltoCon: 'efectivo' });
    expect(await hoy()).toEqual(saldos('1200.00', '290.00'));
    await anularSinCaja(e, { venta: ventas.cv1!, devueltoCon: 'no_se_cobro' });
    expect(await hoy()).toEqual(saldos('850.00', '290.00'));
    await anularSinCaja(e, { venta: ventas.cv2!, devueltoCon: 'mismo_cheque' });
    expect(await hoy()).toEqual(saldos('850.00', '50.00'));
    await anularSinCaja(e, { venta: ventas.cv3!, devueltoCon: 'efectivo' });
    expect(await hoy()).toEqual(saldos('750.00', '50.00'));
    expect(await guardadoAl(e, '2026-12-31')).toEqual(saldos('1150.00', '840.00'));
  });

  it('el reporte lista las anuladas, también las del mismo día, y suma «No se cobró» por persona', async () => {
    const { revision, avisos } = await reporte(e, '2027-01-01', HOY);

    expect(revision.ventasAnuladas.map((v: { devueltoCon: string }) => v.devueltoCon).sort()).toEqual([
      ...['efectivo', 'efectivo', 'mismo_cheque', 'no_se_cobro', 'transferencia'],
    ]);
    expect(revision.noSeCobro).toEqual([
      expect.objectContaining({ papel: 'vendio', cantidad: 1, total: '350.00' }),
      expect.objectContaining({ papel: 'autorizo', persona: 'Berta Ventas', cantidad: 1, total: '350.00' }),
    ]);
    expect(avisos.join(' ')).toContain('cheque que se devolvió');
    expect(avisos.join(' ')).not.toContain('Libro de ventas');
  });

  it('lo que sigue guardado sin recibo tiene antigüedad estimada', async () => {
    await ir('2027-01-20');
    await contado(e, 500);

    const pendientes = await sinDepositar(e);

    expect(await guardadoAl(e, '2027-01-31')).toEqual(saldos('1250.00', '50.00'));
    expect(pendientes.ventasYOtrosPorTramo.hasta_2_dias).toBe('450.00');
    expect(pendientes.ventasYOtrosSinTramo).toBe('0.00');
  });

  it('la migración de «con qué se regresó» supone el medio con que entró y «otro» en lo demás', async () => {
    const filas = await rellenarDeNuevo<{ medio: string; dicho: string }>({
      migracion: '0035_cxc_dg_a_con_que_se_regreso.sql',
      tabla: 'pagos_de_venta',
      restriccion: 'pagos_de_venta_devuelto_con_segun_la_vigencia',
      disparador: 'anotar_devuelto_con',
      columna: 'devuelto_con',
      consulta: `select distinct coalesce(m.clave_de_sistema, 'otra') as medio, p.devuelto_con as dicho
        from cuentas_por_cobrar.pagos_de_venta p join cuentas_por_cobrar.medios_de_pago m on m.id = p.medio_id
        where p.empresa_id = '${e.cuenta.empresaId}' and p.devuelto_con is not null order by 1`,
    });

    expect(filas).toEqual([
      { medio: 'cheque', dicho: 'mismo_cheque' },
      { medio: 'efectivo', dicho: 'efectivo' },
      { medio: 'tarjeta', dicho: 'otro' },
    ]);
  });
});
