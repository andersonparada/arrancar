/**
 * CXC-4: anular un cobro directo no cambia los saldos de fechas anteriores. «Valores por depositar», la lista, los
 * totales y el cuadre de «Cobrado sin caja ni banco» se leen a la fecha; y el tope de la diferencia menor llega en la
 * sesión. Cada caso usa su mes y deja el saldo en cero para el siguiente.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDeAnulacionDeCobro, hashDeDevolucion } from '../modulos/cuentas-por-cobrar/dominio/devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const TOPE_DIRECTO = 'cuentas-por-cobrar.cobros.tope_directo';
const TOPE_DE_DIFERENCIA = 'cuentas-por-cobrar.ajustes.tope_diferencia_menor';
let e: EscenarioDeCobrosApi;
let encargadaId: string;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcalcorte');
  const encargada = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
    nombres: 'Encargada',
    apellidos: 'De anular',
    permisos: ['cuentas-por-cobrar.devoluciones.crear'],
  });
  encargadaId = (await encargada.get('/api/sesion')).cuerpo.usuario.id as string;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.escenario.cuenta.empresaId });
  await configurar(TOPE_DIRECTO, 1_000_000);
});

async function configurar(clave: string, valor: number) {
  const cambio = await entorno.soporte.put(`/api/configuracion/${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

/** Un cobro directo en efectivo, puesto en esa fecha como el dueño de la base. */
async function cobrar(monto: string, fecha: string): Promise<string> {
  const anticipo = { anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'cobro' };
  const cuerpo = { forma: 'directo', medio: 'efectivo', monto, ...anticipo };
  const cobro = await e.cobrar(cuerpo);
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  await comoPropietario('update cuentas_por_cobrar.cobros set fecha = $2 where id = $1', [cobro.cuerpo.id, fecha]);
  return cobro.cuerpo.id as string;
}

/** La autorización la emite VCJ-3b; aquí se siembra como el dueño de la base. */
async function autorizar(accion: string, hash: string): Promise<string> {
  const { empresaId, usuario } = e.escenario.cuenta;
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.autorizaciones_de_caja
       (empresa_id, caja_id, accion, hash_de_operacion, solicitada_por, autorizada_por, autoaprobada, expira_en)
     select $1, c.id, $2, $3, u.id, $4, false, now() + interval '2 minutes'
       from cuentas_por_cobrar.cajas c, core.usuarios u
      where c.empresa_id = $1 and c.clase = 'directa' and u.usuario = $5 returning id`,
    [empresaId, accion, hash, encargadaId, usuario],
  );
  return fila!.id;
}

async function anular(cobroId: string, fecha: string): Promise<void> {
  const autorizacionId = await autorizar('anular_cobro_directo', hashDeAnulacionDeCobro(cobroId));
  const anulado = await e.propietario.post(`${RUTA}/cobros/${cobroId}/anular`, { motivo: 'Error', autorizacionId });
  expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  await comoPropietario('update cuentas_por_cobrar.cobros set fecha_de_anulacion = $2 where id = $1', [cobroId, fecha]);
}

async function depositar(cobroIds: string[], montoDepositado: string, fecha: string): Promise<string> {
  const deposito = await e.propietario.post(`${RUTA}/depositos-de-efectivo`, {
    cuentaBancariaId: e.cuentaBancariaId,
    cobroIds,
    montoDepositado,
  });
  expect(deposito.estado, JSON.stringify(deposito.cuerpo)).toBe(201);
  const id = deposito.cuerpo.id as string;
  await comoPropietario('update cuentas_por_cobrar.depositos_de_efectivo set fecha = $2 where id = $1', [id, fecha]);
  return id;
}

async function reporte(desde: string, hasta: string) {
  const ruta = `${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${desde}&hasta=${hasta}`;
  const respuesta = await e.propietario.get(ruta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

const saldoAl = async (corte: string) => (await reporte(corte, corte)).valoresPorDepositar as string;

describe('un cobro anulado no cambia los saldos de fechas anteriores', () => {
  it('cobrado en un mes y anulado al siguiente: cada mes conserva su lectura', async () => {
    const id = await cobrar('1000.00', '2026-01-31');
    const antes = await reporte('2026-01-01', '2026-01-31');
    expect(antes.valoresPorDepositar).toBe('1000.00');
    await anular(id, '2026-02-02');

    const enero = await reporte('2026-01-01', '2026-01-31');
    expect(enero).toMatchObject({ valoresPorDepositar: '1000.00', efectivoYChequesDelPeriodo: '1000.00' });
    expect(enero.cuadre).toEqual(antes.cuadre);
    expect(enero.cobros).toEqual([
      expect.objectContaining({ id, anulacion: expect.objectContaining({ fecha: '2026-02-02' }) }),
    ]);

    const febrero = await reporte('2026-02-01', '2026-02-28');
    expect(febrero.cuadre).toMatchObject({
      saldoAnterior: '1000.00',
      cobrado: '0.00',
      anuladoDeRecibosAnteriores: '1000.00',
      depositado: '0.00',
      valoresPorDepositar: '0.00',
    });
    expect(febrero.cobros).toEqual([]);
    expect(febrero.anuladosDePeriodosAnteriores).toEqual([
      expect.objectContaining({
        id,
        fecha: '2026-01-31',
        medio: 'efectivo',
        monto: '1000.00',
        numero: expect.any(Number),
        registradoPor: expect.any(String),
        anulacion: {
          fecha: '2026-02-02',
          motivo: 'Error',
          anuladoPor: expect.any(String),
          autorizadoPor: 'Encargada De anular',
          sinOtraPersona: false,
        },
      }),
    ]);
    expect([await saldoAl('2026-02-01'), await saldoAl('2026-02-02')]).toEqual(['1000.00', '0.00']);
    const marzo = await reporte('2026-03-01', '2026-03-01');
    expect(marzo).toMatchObject({ anuladosDePeriodosAnteriores: [], cobros: [] });
  });

  it('cobrado y anulado en el mismo período: aparece marcado y no suma ni resta', async () => {
    const id = await cobrar('200.00', '2026-03-05');
    await anular(id, '2026-03-20');
    const marzo = await reporte('2026-03-01', '2026-03-31');
    expect(marzo.cobros).toEqual([
      expect.objectContaining({ id, anulacion: expect.objectContaining({ fecha: '2026-03-20' }) }),
    ]);
    expect(marzo.totalesPorMedio.efectivo).toBe('0.00');
    expect(marzo.cuadre).toMatchObject({
      cobrado: '0.00',
      anuladoDeRecibosAnteriores: '0.00',
      valoresPorDepositar: '0.00',
    });
  });

  it('depositado, con el depósito anulado y luego el cobro anulado: un corte en cada tramo', async () => {
    const id = await cobrar('300.00', '2026-04-05');
    const deposito = await depositar([id], '300.00', '2026-04-10');
    const anulado = await e.propietario.post(`${RUTA}/depositos-de-efectivo/${deposito}/anular`, { motivo: 'Error' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    await comoPropietario(
      "update cuentas_por_cobrar.depositos_de_efectivo set fecha_de_anulacion = '2026-04-15' where id = $1",
      [deposito],
    );
    await anular(id, '2026-04-20');

    const cortes = ['2026-04-07', '2026-04-12', '2026-04-17', '2026-04-22'];
    const saldos = [];
    for (const corte of cortes) saldos.push(await saldoAl(corte));
    expect(saldos).toEqual(['300.00', '0.00', '300.00', '0.00']);
  });

  it('con una devolución en efectivo anulada y luego anulado él: un corte antes de cada anulación', async () => {
    const id = await cobrar('150.00', '2026-05-05');
    const origenes = [{ cobroId: id, abonoId: null, montoCentavos: 3000 }];
    const firmado = { motivo: 'Sobrante', recibidoPor: 'Juan Quiroa', origenes };
    const hash = hashDeDevolucion({ clienteId: e.clienteId, fecha: HOY, medio: 'efectivo', ...firmado });
    const devolucion = await e.propietario.post(`${RUTA}/devoluciones`, {
      clienteId: e.clienteId,
      motivo: 'Sobrante',
      medio: 'efectivo',
      recibidoPor: 'Juan Quiroa',
      origenes: [{ cobroId: id, monto: '30.00' }],
      autorizacionId: await autorizar('devolver_saldo_directo', hash),
    });
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    const suId = devolucion.cuerpo.id as string;
    await e.propietario.post(`${RUTA}/devoluciones/${suId}/anular`, { motivo: 'Error' });
    await comoPropietario(
      `update cuentas_por_cobrar.devoluciones set fecha = '2026-05-08', anulado_en = '2026-05-12 12:00-06' where id = $1`,
      [suId],
    );
    await anular(id, '2026-05-15');

    const cortes = ['2026-05-06', '2026-05-10', '2026-05-13', '2026-05-16'];
    const saldos = [];
    for (const corte of cortes) saldos.push(await saldoAl(corte));
    expect(saldos).toEqual(['150.00', '120.00', '150.00', '0.00']);
  });

  it('una transferencia anulada al mes siguiente no mueve «Valores por depositar»', async () => {
    const id = await cobrar('80.00', '2026-06-10');
    await comoPropietario(
      "update cuentas_por_cobrar.cobros set medio = 'transferencia', referencia = 'TR-1' where id = $1",
      [id],
    );
    await anular(id, '2026-07-05');

    const junio = await reporte('2026-06-01', '2026-06-30');
    expect(junio).toMatchObject({ valoresPorDepositar: '0.00', efectivoYChequesDelPeriodo: '0.00' });
    expect(junio.totalesPorMedio.transferencia).toBe('80.00');
    const julio = await reporte('2026-07-01', '2026-07-31');
    expect(julio.cuadre).toMatchObject({
      saldoAnterior: '0.00',
      anuladoDeRecibosAnteriores: '0.00',
      depositado: '0.00',
      valoresPorDepositar: '0.00',
    });
    expect(julio.anuladosDePeriodosAnteriores).toEqual([expect.objectContaining({ id, medio: 'transferencia' })]);
  });

  it('sin depósitos anulados, «depositado» es la suma de lo que ligaron los depósitos', async () => {
    const ids = [await cobrar('100.00', '2026-08-01'), await cobrar('50.00', '2026-08-01')];
    const deposito = await depositar(ids, '150.00', '2026-08-03');
    const [real] = await comoPropietario<{ total: string }>(
      'select sum(monto)::text as total from cuentas_por_cobrar.depositos_de_efectivo_recibos where deposito_id = $1',
      [deposito],
    );
    const agosto = await reporte('2026-08-01', '2026-08-31');
    expect(agosto.cuadre.depositado).toBe(real!.total);
    expect(real!.total).toBe('150.00');
  });
});

describe('el tope de la diferencia menor en la sesión', () => {
  it('llega el valor de la empresa, y el plazo por omisión no viaja', async () => {
    await configurar(TOPE_DE_DIFERENCIA, 5);
    const sesion = await e.propietario.get('/api/sesion');
    expect(sesion.cuerpo.configuracion[TOPE_DE_DIFERENCIA]).toBe(5);
    expect(sesion.cuerpo.configuracion).not.toHaveProperty(['cuentas-por-cobrar.vencimientos.meses_por_omision']);
    await configurar(TOPE_DE_DIFERENCIA, 0);
    expect((await e.propietario.get('/api/sesion')).cuerpo.configuracion[TOPE_DE_DIFERENCIA]).toBe(0);
  });
});
