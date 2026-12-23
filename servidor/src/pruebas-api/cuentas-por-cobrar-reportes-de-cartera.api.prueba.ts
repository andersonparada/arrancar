/**
 * CXC-7: los reportes de cartera (antigüedad, saldos, estado de cuenta, por vencer, cobros, saldos a favor y castigos),
 * su Excel y sus permisos; y la fecha de una devolución tras quitar una aplicación.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const REPORTES = `${RUTA}/reportes`;
let e: EscenarioDeCobrosApi;
let facturaId: string;
let cobroId: string;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcreportes');
  facturaId = (await e.facturar('1120.00')).id;
  const cobro = await e.cobrar({
    forma: 'deposito',
    medio: 'transferencia',
    monto: '600.00',
    cuentaBancariaId: e.cuentaBancariaId,
    aplicaciones: [{ cargoId: facturaId, monto: '500.00' }],
  });
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  cobroId = cobro.cuerpo.id as string;
  await castigar('20.00');
});

/** El castigo se registra en CXC-8; aquí se siembra como el dueño de la base. */
async function castigar(monto: string): Promise<void> {
  await comoPropietario(
    `insert into cuentas_por_cobrar.castigos (empresa_id, numero, anio_de_numero, cliente_id, cargo_id, fecha, monto,
       causa, motivo, respaldo, regimen_isr_de_la_empresa)
     select empresa_id, 1, 2026, cliente_id, id, $2, $3, 'insolvencia', 'Quebró', 'Demanda 7', 'utilidades'
       from cuentas_por_cobrar.documentos where id = $1`,
    [facturaId, HOY, monto],
  );
}

const ver = async (ruta: string) => {
  const respuesta = await e.propietario.get(`${REPORTES}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

const excel = async (ruta: string) => {
  const respuesta = await e.propietario.get(`${REPORTES}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return filasDeExcel(respuesta.cuerpo as Buffer);
};

describe('reportes de cartera', () => {
  it('antigüedad y saldos dicen lo mismo, con la clase y el saldo a favor aparte', async () => {
    const antiguedad = await ver('antiguedad');
    expect(antiguedad.tramos).toEqual(['Sin vencer', '1 a 30 días', '31 a 60 días', '61 a 90 días', 'Más de 90 días']);
    expect(antiguedad.totales).toMatchObject({ total: '600.00', aFavor: '100.00' });
    const saldos = await ver('saldos-por-cliente');
    expect(saldos.filas).toEqual([
      expect.objectContaining({ clase: 'formal', porCobrar: '600.00', aFavor: '100.00', neto: '500.00' }),
    ]);
    expect((await ver('saldos-por-cliente?clase=control')).excluido).toEqual({ porCobrar: '600.00', aFavor: '100.00' });
  });

  it('el estado de cuenta corre el saldo hasta el mismo neto', async () => {
    const estado = await ver(`estado-de-cuenta?clienteId=${e.clienteId}`);
    expect(estado).toMatchObject({ saldoAnterior: '0.00', saldoFinal: '500.00' });
    expect(estado.lineas.map((l: { concepto: string; saldo: string }) => [l.concepto, l.saldo])).toEqual([
      ['documento', '1120.00'],
      ['cobro', '520.00'],
      ['castigo', '500.00'],
    ]);
  });

  it('por vencer, cobros, saldos a favor y castigos', async () => {
    expect((await ver('documentos-por-vencer?dias=365')).total).toBe('600.00');
    const cobros = await ver('cobros-realizados');
    expect(cobros.totales).toMatchObject({ cobrado: '600.00', aplicadoFormal: '500.00', saldoAFavorFormal: '100.00' });
    expect(cobros.cobros[0]).toMatchObject({ cuentaBancaria: 'Cuenta de cobros', forma: 'deposito' });
    const enEfectivo = await ver(`cobros-realizados?medio=efectivo`);
    expect(enEfectivo).toMatchObject({ cobros: [], excluido: '600.00' });
    expect(enEfectivo.filtros).toContain('Medio: efectivo · Cuenta: todas');
    const porCuenta = await ver(`cobros-realizados?cuentaBancariaId=${e.cuentaBancariaId}`);
    expect(porCuenta).toMatchObject({ excluido: '0.00' });
    expect(porCuenta.filtros).toContain('Cuenta: Cuenta de cobros');
    expect((await ver('saldos-a-favor')).filas).toEqual([
      expect.objectContaining({ origen: 'pago_de_mas', monto: '100.00', dias: 0 }),
    ]);
    const castigos = await ver('castigos');
    expect(castigos.totales).toEqual({ castigado: '20.00', recuperado: '0.00' });
    expect(castigos.filas[0]).toMatchObject({ causa: 'insolvencia', regimenIsr: 'utilidades', respaldo: 'Demanda 7' });
  });

  it('cada reporte sale a Excel', async () => {
    const antiguedad = await excel('antiguedad/exportar');
    expect(antiguedad[0]).toEqual(expect.arrayContaining(['Cliente', 'Clase', 'Sin vencer', 'Total por cobrar']));
    expect(antiguedad).toHaveLength(2);
    expect(await excel(`estado-de-cuenta/exportar?clienteId=${e.clienteId}`)).toHaveLength(4);
    for (const ruta of ['saldos-por-cliente', 'documentos-por-vencer', 'cobros-realizados', 'saldos-a-favor']) {
      expect((await excel(`${ruta}/exportar`)).length).toBeGreaterThan(0);
    }
    expect(await excel('castigos/exportar')).toHaveLength(2);
  });

  it('valida el rango y el cliente, y exige permiso', async () => {
    const largo = await e.propietario.get(`${REPORTES}/castigos?desde=2020-01-01`);
    expect(largo.cuerpo.error.codigo).toBe('rango_de_reporte_muy_largo');
    const ajeno = await e.propietario.get(`${REPORTES}/estado-de-cuenta?clienteId=${crypto.randomUUID()}`);
    expect(ajeno.estado).toBe(404);
    const sinPermiso = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Solo',
      apellidos: 'Cobros',
      permisos: ['cuentas-por-cobrar.cobros.ver', 'cuentas-por-cobrar.reportes-de-cartera.ver'],
    });
    expect((await sinPermiso.get(`${REPORTES}/antiguedad`)).estado).toBe(200);
    expect((await sinPermiso.get(`${REPORTES}/antiguedad/exportar`)).estado).toBe(403);
  });
});

describe('anular un cobro', () => {
  it('no cambia el pasado y queda en anulados del período', async () => {
    const anulado = await e.propietario.post(`${RUTA}/cobros/${cobroId}/anular`, { motivo: 'Mal registrado' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    const cobros = await ver('cobros-realizados');
    expect(cobros.totales.cobrado).toBe('0.00');
    expect(cobros.anulados).toEqual([expect.objectContaining({ estado: 'anulado', motivoDeBaja: 'Mal registrado' })]);
    const estado = await ver(`estado-de-cuenta?clienteId=${e.clienteId}&mostrarAnulados=true`);
    expect(estado.saldoFinal).toBe('1100.00');
    expect(estado.lineas).toHaveLength(4);
  });
});

describe('fecha de una devolución', () => {
  it('no puede ser anterior al día en que se quitó la aplicación que liberó el dinero', async () => {
    const factura = await e.facturar('50.00');
    const cobro = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '50.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '50.00' }],
    });
    const [aplicacion] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.aplicaciones_de_cobros where cobro_id = $1',
      [cobro.cuerpo.id],
    );
    await comoPropietario('update cuentas_por_cobrar.cobros set fecha = fecha - 10 where id = $1', [cobro.cuerpo.id]);
    const quitada = await e.propietario.post(`${RUTA}/aplicaciones-de-cobros/${aplicacion!.id}/quitar`, {
      motivo: 'Era de otra factura',
    });
    expect(quitada.estado, JSON.stringify(quitada.cuerpo)).toBe(204);
    const devolver = (fecha: string) =>
      e.propietario.post(`${RUTA}/devoluciones`, {
        clienteId: e.clienteId,
        fecha,
        motivo: 'Pagó de más',
        medio: 'nota_de_debito',
        cuentaBancariaId: e.cuentaBancariaId,
        recibidoPor: 'Juan Quiroa',
        origenes: [{ cobroId: cobro.cuerpo.id, monto: '50.00' }],
      });
    const [dia] = await comoPropietario<{ ayer: string }>(
      "select ((now() at time zone 'America/Guatemala')::date - 1)::text as ayer",
      [],
    );
    expect((await devolver(dia!.ayer)).cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    expect((await devolver(HOY)).estado).toBe(201);
  });
});
