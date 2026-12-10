/**
 * Multimoneda: Ventas y cobros contabiliza en quetzales y no conoce la moneda extranjera, así que una nota de crédito
 * de una cuenta en dólares no se liga a un cobro (diseño de Multimoneda §7.2 punto 6).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi } from './soporte/escenario-de-cobros.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Prueba de cobros con cuenta en dólares';
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcusd');
  await entorno.soporte.put(`/api/plataforma/cuentas/${e.escenario.cuenta.cuentaId}/modulos/multimoneda`);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.escenario.cuenta.empresaId });
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: HOY,
    referencia: '7.5',
    motivo: MOTIVO,
  });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
});

afterAll(async () => {
  await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

async function notaMarcadaEnDolares(monto: string): Promise<string> {
  const banco = await e.propietario.post('/api/bancos/bancos', {
    nombre: 'Banco USD',
    observaciones: null,
    activo: true,
  });
  const cuenta = await e.propietario.post('/api/bancos/cuentas-bancarias', {
    nombre: 'Cuenta USD',
    bancoId: banco.cuerpo.id as string,
    numero: 'usd-1',
    tipo: 'monetaria',
    moneda: 'USD',
    observaciones: null,
    activo: true,
  });
  expect(cuenta.estado, JSON.stringify(cuenta.cuerpo)).toBe(201);
  const nota = await e.propietario.post('/api/bancos/notas', {
    cuentaBancariaId: cuenta.cuerpo.id as string,
    tipo: 'credito',
    fecha: HOY,
    monto,
    referencia: null,
    beneficiario: null,
    observaciones: null,
    conceptoId: await conceptoGeneral(e.propietario),
  });
  expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
  await comoPropietario(
    `update bancos.movimientos set concepto_id = (select id from bancos.conceptos where clave_de_sistema = 'cobro_a_cliente' and empresa_id = $1) where id = $2`,
    [e.escenario.cuenta.empresaId, nota.cuerpo.id],
  );
  return nota.cuerpo.id as string;
}

describe('cobro con una nota ligada de una cuenta en dólares', () => {
  it('no se liga: el monto de la nota está en dólares', async () => {
    const factura = await e.facturar('250.00');
    const nota = await notaMarcadaEnDolares('250.00');

    const cobro = await e.cobrar({
      forma: 'nota_ligada',
      medio: 'transferencia',
      movimientoId: nota,
      aplicaciones: [{ cargoId: factura.id, monto: '250.00' }],
    });

    expect(cobro.cuerpo.error.codigo).toBe('nota_no_ligable');
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '250.00' });
  });
});
