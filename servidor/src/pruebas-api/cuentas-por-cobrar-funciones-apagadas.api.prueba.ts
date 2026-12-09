import { beforeAll, describe, expect, it } from 'vitest';
import { fijar, MODULOS_DE_VENTAS } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const RUTA = '/api/cuentas-por-cobrar';
const ID = '11111111-1111-4111-8111-111111111111';
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Funciones apagadas',
    usuario: 'propietariofuncionesapag',
    modulos: MODULOS_DE_VENTAS,
  });
});

describe('funciones apagadas: los casos de uso reales se rechazan', () => {
  it('con la caja apagada no abre turnos', async () => {
    const respuesta = await cuenta.propietario.post(`${RUTA}/turnos`, { cajaId: ID, fondoInicial: '0' });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('caja_no_disponible');
  });

  it('con la caja apagada se crean cajas igual (catálogo de configuración)', async () => {
    const respuesta = await cuenta.propietario.post(`${RUTA}/cajas`, { nombre: 'Caja sin encender', clase: 'directa' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('con la cartera apagada no registra cobros ni aplica abonos', async () => {
    await fijar(cuenta.empresaId, 'credito = false, cartera = false');

    const cobro = await cuenta.propietario.post(`${RUTA}/cobros`, { clienteId: ID, forma: 'directo' });
    const abono = await cuenta.propietario.post(`${RUTA}/abonos/${ID}/aplicar`, {
      aplicaciones: [{ cargoId: ID, monto: '1.00' }],
    });

    expect(cobro.cuerpo.error.codigo).toBe('cartera_no_disponible');
    expect(abono.cuerpo.error.codigo).toBe('cartera_no_disponible');
  });
});
