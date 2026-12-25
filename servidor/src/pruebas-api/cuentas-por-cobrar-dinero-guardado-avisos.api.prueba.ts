/**
 * CXC-DG-A2: una venta de contado anulada otro día no vuelve a contar en la antigüedad, el aviso del saldo negativo sale
 * del saldo único y la auditoría no dice saldos a quien no ve los reportes de cartera.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularSinCaja,
  contado,
  DEPOSITOS,
  prepararGuardado,
  reporte,
  sinDepositar,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let primera: { id: string; total: string };

const ir = (fecha: string) => viajarA(fecha, [e.dueno, e.autoriza.cliente]);

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'GuardadoAvisos',
    modulos: ['terceros', 'cuentas-por-cobrar', 'bancos'],
    desde: '2026-12-01',
  });
  primera = await contado(e, 1000);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('dinero guardado sin recibo', () => {
  it('la venta anulada otro día no rejuvenece el dinero viejo', async () => {
    await ir('2027-01-09');
    const segunda = await contado(e, 1000);
    await ir('2027-01-10');
    await anularSinCaja(e, { venta: segunda, devueltoCon: 'efectivo' });

    const pendientes = await sinDepositar(e);

    expect(pendientes.ventasYOtros).toBe('1000.00');
    expect(pendientes.ventasYOtrosPorTramo).toMatchObject({ hasta_2_dias: '0.00', mas_de_30_dias: '1000.00' });
  });

  it('una venta ya depositada y devuelta en efectivo deja el saldo negativo y el reporte lo avisa', async () => {
    const cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de los avisos');
    const deposito = { cuentaBancariaId, montoSinRecibo: '1000.00', montoDepositado: '1000.00' };
    const depositado = await e.dueno.post(DEPOSITOS, deposito);
    expect(depositado.estado, JSON.stringify(depositado.cuerpo)).toBe(201);
    await anularSinCaja(e, { venta: primera, devueltoCon: 'efectivo' });

    const enero = await reporte(e, '2027-01-01', '2027-01-31');

    expect(enero.avisos).toContain('Se devolvió Q 1000.00 más de lo que había guardado: cuente el dinero guardado.');
  });

  it('quien solo ve la auditoría no lee en ella los saldos del depósito', async () => {
    const lector = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Lucia',
      apellidos: 'Auditora',
      permisos: ['auditoria.ver', 'cajas.ver', 'cajas.ver-todas', 'cobros.depositar-efectivo'].map(
        (permiso) => `cuentas-por-cobrar.${permiso}`,
      ),
    });
    // La auditoría lleva la hora real de la base, no la del reloj de la prueba.
    const real = (dias: number) => new Date(vi.getRealSystemTime() + dias * 86_400_000).toISOString().slice(0, 10);
    const ruta = `/api/cuentas-por-cobrar/reportes/auditoria?desde=${real(-1)}&hasta=${real(1)}`;
    const depositos = async (cliente: typeof lector) => {
      const respuesta = await cliente.get(ruta);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      const filas = respuesta.cuerpo.secciones[0].filas as Record<string, unknown>[];
      return filas.filter((fila) => fila.recurso === 'depositos-de-efectivo');
    };

    expect(await depositos(lector)).toEqual([expect.objectContaining({ detalle: null, motivo: null })]);
    expect((await depositos(e.cuenta.propietario))[0]?.detalle).toContain('habiaSinRecibo');
  });
});
