import { MonedasFijas } from '../../../pruebas/dobles-de-moneda.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  NumeroDeTarjetaCompleto,
  TarjetaInvalida,
  TarjetaSinCheques,
  TipoDeCuentaConMovimientos,
} from '../../../dominio/errores-de-tarjeta.js';
import { CuentasBancariasEnMemoria } from '../../../pruebas/dobles-de-cuentas-bancarias.js';
import type { SolicitudDeCuentaBancaria } from '../../dto/cuenta-bancaria.dto.js';
import { ActualizarCuentaBancaria } from './actualizar-cuenta-bancaria.js';
import { CrearCuentaBancaria } from './crear-cuenta-bancaria.js';

const operador = operadorDePrueba();
const BANCO = '00000000-0000-4000-8000-000000000001';

const monetaria = (cambios: Partial<SolicitudDeCuentaBancaria> = {}): SolicitudDeCuentaBancaria => ({
  nombre: 'Monetaria',
  bancoId: BANCO,
  numero: '001-000001-1',
  tipo: 'monetaria',
  observaciones: null,
  activo: true,
  ...cambios,
});

const tarjeta = (cambios: Partial<SolicitudDeCuentaBancaria> = {}): SolicitudDeCuentaBancaria =>
  monetaria({
    nombre: 'Visa empresarial',
    numero: '9988776655',
    tipo: 'tarjeta_de_credito',
    ultimos4: '4242',
    limiteDeCredito: '25000.00',
    diaDeCorte: 25,
    diasParaPagar: 20,
    ...cambios,
  });

let registros: CuentasBancariasEnMemoria;
let crear: CrearCuentaBancaria;
let actualizar: ActualizarCuentaBancaria;

beforeEach(() => {
  registros = new CuentasBancariasEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria: new AuditoriaEnMemoria(),
    monedas: new MonedasFijas(),
  };
  crear = new CrearCuentaBancaria(dependencias);
  actualizar = new ActualizarCuentaBancaria(dependencias);
});

describe('una cuenta de tipo tarjeta de crédito', () => {
  it('se registra con su límite, su corte y los últimos 4 dígitos', async () => {
    const creada = await crear.ejecutar(operador, tarjeta());

    expect(creada).toMatchObject({
      tipo: 'tarjeta_de_credito',
      ultimos4: '4242',
      limiteDeCredito: '25000.00',
      diaDeCorte: 25,
      diasParaPagar: 20,
      tarjetaPrincipalId: null,
    });
  });

  it('rechaza el número completo de la tarjeta (Luhn) en el número de cuenta', async () => {
    await expect(crear.ejecutar(operador, tarjeta({ numero: '4111 1111 1111 1111' }))).rejects.toThrow(
      NumeroDeTarjetaCompleto,
    );
  });

  it('el mismo número en una cuenta monetaria no se toma por tarjeta', async () => {
    const creada = await crear.ejecutar(operador, monetaria({ numero: '4111111111111111' }));

    expect(creada.tipo).toBe('monetaria');
  });

  it('exige los últimos 4 dígitos', async () => {
    await expect(crear.ejecutar(operador, tarjeta({ ultimos4: null }))).rejects.toThrow(TarjetaInvalida);
  });

  it('una cuenta monetaria no lleva datos de tarjeta', async () => {
    await expect(crear.ejecutar(operador, monetaria({ limiteDeCredito: '100.00' }))).rejects.toThrow(TarjetaInvalida);
  });
});

describe('la tarjeta principal de una tarjeta bimonetaria', () => {
  it('es otra tarjeta del mismo emisor', async () => {
    const principal = await crear.ejecutar(operador, tarjeta());

    const secundaria = await crear.ejecutar(
      operador,
      tarjeta({ nombre: 'Visa en dólares', numero: '9988776656', tarjetaPrincipalId: principal.id }),
    );

    expect(secundaria.tarjetaPrincipalId).toBe(principal.id);
  });

  it('no puede ser una cuenta que no es tarjeta', async () => {
    const deposito = await crear.ejecutar(operador, monetaria());

    await expect(crear.ejecutar(operador, tarjeta({ tarjetaPrincipalId: deposito.id }))).rejects.toThrow(
      TarjetaInvalida,
    );
  });

  it('no puede ser de otro emisor', async () => {
    const principal = await crear.ejecutar(operador, tarjeta());

    const deOtroEmisor = tarjeta({
      nombre: 'Otra',
      numero: '1234567890',
      bancoId: '00000000-0000-4000-8000-000000000002',
      tarjetaPrincipalId: principal.id,
    });

    await expect(crear.ejecutar(operador, deOtroEmisor)).rejects.toThrow(TarjetaInvalida);
  });

  it('no puede ser a su vez secundaria', async () => {
    const principal = await crear.ejecutar(operador, tarjeta());
    const secundaria = await crear.ejecutar(
      operador,
      tarjeta({ nombre: 'Segunda', numero: '9988776656', tarjetaPrincipalId: principal.id }),
    );

    const tercera = tarjeta({ nombre: 'Tercera', numero: '9988776657', tarjetaPrincipalId: secundaria.id });

    await expect(crear.ejecutar(operador, tercera)).rejects.toThrow(TarjetaInvalida);
  });

  it('una tarjeta que ya es principal de otra no puede volverse secundaria', async () => {
    const primera = await crear.ejecutar(operador, tarjeta());
    await crear.ejecutar(
      operador,
      tarjeta({ nombre: 'Segunda', numero: '9988776656', tarjetaPrincipalId: primera.id }),
    );
    const otra = await crear.ejecutar(operador, tarjeta({ nombre: 'Otra', numero: '9988776660' }));

    const cambio = actualizar.ejecutar(operador, {
      cuentaBancariaId: primera.id,
      solicitud: tarjeta({ tarjetaPrincipalId: otra.id }),
    });

    await expect(cambio).rejects.toThrow(TarjetaInvalida);
  });

  it('una principal de otras no puede dejar de ser tarjeta ni cambiar de emisor', async () => {
    const principal = await crear.ejecutar(operador, tarjeta());
    await crear.ejecutar(
      operador,
      tarjeta({ nombre: 'Segunda', numero: '9988776656', tarjetaPrincipalId: principal.id }),
    );

    const aMonetaria = actualizar.ejecutar(operador, {
      cuentaBancariaId: principal.id,
      solicitud: monetaria({ nombre: principal.nombre }),
    });
    const deBanco = actualizar.ejecutar(operador, {
      cuentaBancariaId: principal.id,
      solicitud: tarjeta({ bancoId: '00000000-0000-4000-8000-000000000002' }),
    });

    await expect(aMonetaria).rejects.toThrow(TarjetaInvalida);
    await expect(deBanco).rejects.toThrow(TarjetaInvalida);
  });

  it('una principal que no existe responde que no existe', async () => {
    const inexistente = tarjeta({ tarjetaPrincipalId: '00000000-0000-4000-8000-0000000000ff' });

    await expect(crear.ejecutar(operador, inexistente)).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('cambiar el tipo de una cuenta', () => {
  it('sin movimientos pasa de monetaria a tarjeta', async () => {
    const creada = await crear.ejecutar(operador, monetaria());

    const cambiada = await actualizar.ejecutar(operador, {
      cuentaBancariaId: creada.id,
      solicitud: tarjeta({ nombre: 'Monetaria', numero: '001-000001-1' }),
    });

    expect(cambiada.tipo).toBe('tarjeta_de_credito');
  });

  it('con movimientos no pasa a tarjeta ni vuelve de ella', async () => {
    const deposito = await crear.ejecutar(operador, monetaria());
    const credito = await crear.ejecutar(operador, tarjeta());
    registros.usos.set(deposito.id, { movimientos: true });
    registros.usos.set(credito.id, { movimientos: true });

    const aTarjeta = actualizar.ejecutar(operador, { cuentaBancariaId: deposito.id, solicitud: tarjeta() });
    const aMonetaria = actualizar.ejecutar(operador, { cuentaBancariaId: credito.id, solicitud: monetaria() });

    await expect(aTarjeta).rejects.toThrow(TipoDeCuentaConMovimientos);
    await expect(aMonetaria).rejects.toThrow(TipoDeCuentaConMovimientos);
  });

  it('con chequeras no pasa a tarjeta', async () => {
    const deposito = await crear.ejecutar(operador, monetaria());
    registros.usos.set(deposito.id, { chequeras: true });

    const cambio = actualizar.ejecutar(operador, { cuentaBancariaId: deposito.id, solicitud: tarjeta() });

    await expect(cambio).rejects.toThrow(TarjetaSinCheques);
  });

  it('con movimientos puede pasar de monetaria a ahorro', async () => {
    const deposito = await crear.ejecutar(operador, monetaria());
    registros.usos.set(deposito.id, { movimientos: true });

    const cambiada = await actualizar.ejecutar(operador, {
      cuentaBancariaId: deposito.id,
      solicitud: monetaria({ tipo: 'ahorro' }),
    });

    expect(cambiada.tipo).toBe('ahorro');
  });
});
