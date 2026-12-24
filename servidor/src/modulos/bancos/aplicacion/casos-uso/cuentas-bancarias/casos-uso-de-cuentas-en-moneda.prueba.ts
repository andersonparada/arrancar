import { describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { MonedaNoDisponible } from '../../../../core/monedas/dominio/errores.js';
import { CuentaBancariaInvalido } from '../../../dominio/cuenta-bancaria.js';
import { CuentasBancariasEnMemoria } from '../../../pruebas/dobles-de-cuentas-bancarias.js';
import { MonedasFijas } from '../../../pruebas/dobles-de-moneda.js';
import { MonedaDeCuentaConMovimientos } from '../../errores-de-moneda.js';
import type { SolicitudDeCuentaBancaria } from '../../dto/cuenta-bancaria.dto.js';
import { ActualizarCuentaBancaria } from './actualizar-cuenta-bancaria.js';
import { CrearCuentaBancaria } from './crear-cuenta-bancaria.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeCuentaBancaria> = {}): SolicitudDeCuentaBancaria => ({
  nombre: 'Cuenta en dólares',
  bancoId: '00000000-0000-4000-8000-000000000001',
  numero: '123-456',
  tipo: 'monetaria',
  observaciones: null,
  activo: true,
  ...cambios,
});

function entorno(monedas = new MonedasFijas(['USD'])) {
  const registros = new CuentasBancariasEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    monedas,
  };
  return {
    registros,
    auditoria,
    crear: new CrearCuentaBancaria(dependencias),
    actualizar: new ActualizarCuentaBancaria(dependencias),
  };
}

describe('la moneda de una cuenta nueva', () => {
  it('sin moneda es en quetzales', async () => {
    const creada = await entorno().crear.ejecutar(operador, solicitud());

    expect(creada.moneda).toBe('GTQ');
  });

  it('acepta una moneda extranjera que Multimoneda ofrece', async () => {
    const creada = await entorno().crear.ejecutar(operador, solicitud({ moneda: 'USD' }));

    expect(creada.moneda).toBe('USD');
  });

  it('rechaza una moneda que Multimoneda no ofrece', async () => {
    await expect(entorno().crear.ejecutar(operador, solicitud({ moneda: 'EUR' }))).rejects.toThrow(MonedaNoDisponible);
  });

  it('con Multimoneda inactivo (sin monedas) solo acepta quetzales', async () => {
    const sinModulo = entorno(new MonedasFijas([]));

    await expect(sinModulo.crear.ejecutar(operador, solicitud({ moneda: 'USD' }))).rejects.toThrow(MonedaNoDisponible);
    expect((await sinModulo.crear.ejecutar(operador, solicitud({ moneda: 'GTQ' }))).moneda).toBe('GTQ');
  });

  it('el código debe ser de tres letras', async () => {
    await expect(entorno().crear.ejecutar(operador, solicitud({ moneda: 'DOLAR' }))).rejects.toThrow(
      CuentaBancariaInvalido,
    );
  });
});

describe('cambiar la moneda de una cuenta', () => {
  it('sin movimientos se puede, y queda en la auditoría como corrección con la cuenta como estaba', async () => {
    const casos = entorno();
    const creada = await casos.crear.ejecutar(operador, solicitud());

    const cambiada = await casos.actualizar.ejecutar(operador, {
      cuentaBancariaId: creada.id,
      solicitud: solicitud({ moneda: 'USD' }),
    });

    expect(cambiada.moneda).toBe('USD');
    expect(casos.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.cuentas-bancarias',
        registroId: creada.id,
        accion: 'corregir',
        anterior: expect.objectContaining({ moneda: 'GTQ' }),
      }),
    ]);
  });

  it('con movimientos, aunque estén anulados, no se puede', async () => {
    const casos = entorno();
    const creada = await casos.crear.ejecutar(operador, solicitud());
    casos.registros.usos.set(creada.id, { movimientos: true });

    await expect(
      casos.actualizar.ejecutar(operador, { cuentaBancariaId: creada.id, solicitud: solicitud({ moneda: 'USD' }) }),
    ).rejects.toThrow(MonedaDeCuentaConMovimientos);
    expect(casos.auditoria.entradas).toEqual([]);
  });

  it('sin moneda en la solicitud conserva la que tiene, aunque tenga movimientos', async () => {
    const casos = entorno();
    const creada = await casos.crear.ejecutar(operador, solicitud({ moneda: 'USD' }));
    casos.registros.usos.set(creada.id, { movimientos: true });

    const editada = await casos.actualizar.ejecutar(operador, {
      cuentaBancariaId: creada.id,
      solicitud: solicitud({ nombre: 'Otro nombre' }),
    });

    expect(editada).toMatchObject({ nombre: 'Otro nombre', moneda: 'USD' });
    expect(casos.auditoria.entradas).toMatchObject([{ accion: 'corregir', anterior: { moneda: 'USD' } }]);
  });

  it('la moneda nueva debe estar disponible', async () => {
    const casos = entorno();
    const creada = await casos.crear.ejecutar(operador, solicitud());

    await expect(
      casos.actualizar.ejecutar(operador, { cuentaBancariaId: creada.id, solicitud: solicitud({ moneda: 'EUR' }) }),
    ).rejects.toThrow(MonedaNoDisponible);
  });
});
