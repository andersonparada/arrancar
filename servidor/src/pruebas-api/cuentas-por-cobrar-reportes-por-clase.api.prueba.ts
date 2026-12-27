/**
 * CXC-7: los reportes de cartera con recibos de las dos clases, un cruce y los anticipos sin factura, por la API: cada
 * clase cuadra, el papel y el Excel dicen sus filtros y no se aplica con fecha anterior a la liberación del dinero.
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
const ANTICIPOS = 'anticipos-de-servicio-vencidos';
let e: EscenarioDeCobrosApi;
let facturaId: string;

const cobrar = async (monto: string, cambios: Record<string, unknown>) => {
  const respuesta = await e.cobrar({
    ...{ forma: 'deposito', medio: 'transferencia', monto, cuentaBancariaId: e.cuentaBancariaId },
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcclases');
  facturaId = (await e.facturar('1000.00')).id;
  const anticipo = { naturaleza: 'bien' };
  const reciboDeControl = await cobrar('1000.00', { anticipo, claseDelSaldoAFavor: 'pago_de_control' });
  const cruce = await e.propietario.post(`${RUTA}/cobros/${reciboDeControl}/cruzar`, {
    ...{ cargoId: facturaId, monto: '1000.00', motivo: 'Pidió cruzar' },
  });
  expect(cruce.estado, JSON.stringify(cruce.cuerpo)).toBe(200);
});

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

const estado = (clase: string) => ver(`estado-de-cuenta?clienteId=${e.clienteId}&clase=${clase}`);

describe('reportes por clase', () => {
  it('cada clase cuadra en el estado de cuenta, los saldos y la antigüedad', async () => {
    for (const clase of ['todas', 'formal', 'control']) {
      expect((await estado(clase)).saldoFinal).toBe('0.00');
      expect((await ver(`saldos-por-cliente?clase=${clase}`)).totales.neto).toBe('0.00');
      expect((await ver(`antiguedad?clase=${clase}`)).totales.total).toBe('0.00');
    }
    const todas = await estado('todas');
    expect(todas.lineas.map((l: { concepto: string }) => l.concepto)).toEqual(['documento', 'cobro']);
    expect(todas.saldoPorClase).toEqual({ formal: '0.00', control: '0.00' });
    expect((await estado('formal')).lineas.map((l: { concepto: string }) => l.concepto)).toEqual([
      'documento',
      'cruce',
    ]);
  });

  it('el Excel del estado de cuenta sí lleva los dos renglones del par', async () => {
    const filas = await excel(`estado-de-cuenta/exportar?clienteId=${e.clienteId}`);
    expect(filas.filter((fila) => fila.includes('Cruce de saldo'))).toHaveLength(2);
  });

  it('lo cobrado sigue la clase del cargo pagado, con lo excluido y los filtros', async () => {
    const formal = await ver('cobros-realizados?clase=formal&forma=deposito');
    expect(formal).toMatchObject({ excluido: '0.00', totales: { cobrado: '1000.00', aplicadoFormal: '1000.00' } });
    expect(formal.filtros).toBe(
      'Cliente: todos · Clase: solo formales (incluye saldos iniciales) · Forma: depósito en el banco · Medio: todos · Cuenta: todas',
    );
    expect(formal.notas[0]).toContain('use «Todas»');
    const control = await ver('cobros-realizados?clase=control');
    expect(control).toMatchObject({ cobros: [], excluido: '1000.00', totales: { cobrado: '0.00' } });
  });
});

describe('fecha al aplicar un saldo a favor', () => {
  it('no puede ser anterior al día en que el dinero quedó libre', async () => {
    const primera = await e.facturar('100.00');
    const segunda = await e.facturar('100.00');
    const cobroId = await cobrar('100.00', { aplicaciones: [{ cargoId: primera.id, monto: '100.00' }] });
    await comoPropietario('update cuentas_por_cobrar.cobros set fecha = fecha - 10 where id = $1', [cobroId]);
    await comoPropietario(`update cuentas_por_cobrar.documentos set fecha_emision = fecha_emision - 10 where id = $1`, [
      segunda.id,
    ]);
    const [aplicacion] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.aplicaciones_de_cobros where cobro_id = $1',
      [cobroId],
    );
    await e.propietario.post(`${RUTA}/aplicaciones-de-cobros/${aplicacion!.id}/quitar`, { motivo: 'Era de otra' });
    const [dia] = await comoPropietario<{ ayer: string }>(
      "select ((now() at time zone 'America/Guatemala')::date - 1)::text as ayer",
      [],
    );
    const aplicar = (fecha: string) =>
      e.propietario.post(`${RUTA}/cobros/${cobroId}/aplicar`, {
        fecha,
        aplicaciones: [{ cargoId: segunda.id, monto: '100.00' }],
      });
    const antes = await aplicar(dia!.ayer);
    expect(antes.cuerpo.error.mensaje).toBe(
      `Ese dinero quedó libre el ${HOY.split('-').reverse().join('/')}. Use esa fecha o una posterior.`,
    );
    expect((await aplicar(HOY)).estado).toBe(200);
  });
});

describe('anticipos sin factura', () => {
  it('con y sin la casilla, en Excel y sin el permiso de exportar', async () => {
    const servicio = (fechaPactadaDePrestacion: string) => ({
      anticipo: { naturaleza: 'servicio', fechaPactadaDePrestacion },
      claseDelSaldoAFavor: 'cobro',
    });
    await cobrar('300.00', servicio('2026-01-15'));
    await cobrar('200.00', servicio('2099-01-15'));
    const vencidos = await ver(ANTICIPOS);
    expect(vencidos).toMatchObject({ total: '300.00', porLlegar: { anticipos: 1, monto: '200.00' } });
    expect(vencidos.filas[0]).toMatchObject({ monto: '300.00', facturado: '0.00', sinFactura: '300.00' });
    const todos = await ver(`${ANTICIPOS}?incluirSinVencer=true`);
    expect(todos).toMatchObject({ total: '500.00', porLlegar: null });
    expect(todos.filtros).toBe('Incluye los que aún no llegan a su fecha');
    expect(await excel(`${ANTICIPOS}/exportar`)).toHaveLength(2);
    const sinExportar = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      ...{ nombres: 'Ve', apellidos: 'Reportes', permisos: ['cuentas-por-cobrar.reportes-de-cartera.ver'] },
    });
    expect((await sinExportar.get(`${REPORTES}/${ANTICIPOS}`)).estado).toBe(200);
    expect((await sinExportar.get(`${REPORTES}/${ANTICIPOS}/exportar`)).estado).toBe(403);
  });
});
