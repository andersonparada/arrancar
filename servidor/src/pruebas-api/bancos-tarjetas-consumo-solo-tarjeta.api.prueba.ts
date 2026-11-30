/**
 * TC-3: el concepto «Consumos de tarjeta por documentar» es solo de las tarjetas de crédito
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.2).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { conceptoDeSistema, conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { cargoEnTarjeta } from './soporte/escenarios-de-tarjetas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let monetariaId = '';
let consumoId = '';
let generalId = '';

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Consumo', usuario: 'propietarioconsumo', modulos: ['bancos'] });
  monetariaId = await crearCuentaBancaria(cuenta.propietario, 'Monetaria de consumo');
  consumoId = (await conceptoDeSistema(cuenta.propietario, 'consumo_por_documentar')).id;
  generalId = await conceptoGeneral(cuenta.propietario);
});

describe('el consumo por documentar fuera de las tarjetas', () => {
  it('no se elige al crear una nota en una cuenta monetaria', async () => {
    const respuesta = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: monetariaId,
      conceptoId: consumoId,
      fecha: '2026-01-12',
      monto: '5000.00',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('concepto_solo_de_tarjeta');
  });

  it('no se elige al reclasificar una nota de una cuenta monetaria', async () => {
    const nota = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: monetariaId,
      conceptoId: generalId,
      fecha: '2026-01-12',
      monto: '100.00',
    });

    const respuesta = await cuenta.propietario.post('/api/bancos/notas/reclasificar', {
      movimientoIds: [nota.cuerpo.id],
      conceptoId: consumoId,
    });

    expect(nota.estado).toBe(201);
    expect(respuesta.estado).toBe(422);
    expect(JSON.stringify(respuesta.cuerpo)).toContain('concepto_solo_de_tarjeta');
  });
});
