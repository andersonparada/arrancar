/**
 * CXC-6: el cambio de la fecha de inicio avisa a Ventas y cobros. Sin Bancos, que con una cuenta creada rechaza antes
 * cualquier cambio.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

describe('fecha de inicio con saldos iniciales de clientes', () => {
  it('no se mueve a una fecha igual o anterior a la de un saldo inicial, y sí a una posterior', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Fecha de inicio',
      usuario: 'fechacartera',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    const carga = `/api/empresas/${cuenta.empresaId}/carga-inicial`;
    const { clienteId } = await registrarCliente(cuenta, 'Comercial Ochoa');
    expect((await cuenta.propietario.put(carga, { fechaDeInicio: '2026-01-01' })).estado).toBeLessThan(300);
    const saldo = await cuenta.propietario.post('/api/cuentas-por-cobrar/saldos-iniciales', {
      clienteId,
      tipo: 'otro_cargo',
      numero: '1',
      fechaEmision: '2025-12-31',
      total: '10.00',
      saldoPendiente: '10.00',
    });
    expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);

    const antes = await cuenta.propietario.put(carga, { fechaDeInicio: '2025-12-31' });
    expect(antes.cuerpo.error.codigo).toBe('saldo_inicial_posterior_al_inicio');
    expect((await cuenta.propietario.put(carga, { fechaDeInicio: '2026-02-01' })).estado).toBeLessThan(300);
  });
});
