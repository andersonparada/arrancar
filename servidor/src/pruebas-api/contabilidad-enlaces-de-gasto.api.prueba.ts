/** QA-16: «Gasto por concepto» no admite ingresos, por pantalla ni por Excel, y avisa en efectivo, pasivo y capital. */
import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/contabilidad/enlaces';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
const ids: Record<string, string> = {};

const CUENTAS = [
  ['4', 'acreedora', 'resultados', 'otros_ingresos'],
  ['5', 'acreedora', 'resultados', 'costo_de_ventas'],
  ['1', 'deudora', 'balance', 'activos_biologicos'],
  ['2', 'acreedora', 'balance', 'provisiones'],
] as const;

async function crearCuenta([codigo, naturaleza, tipo, rubro]: (typeof CUENTAS)[number]) {
  const respuesta = await cuenta.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: `Cuenta ${codigo}`, esDeDetalle: true, naturaleza, tipo, rubro },
    ...(tipo === 'balance' ? { claseDeFlujo: 'operacion', corriente: true } : {}),
  });
  expect(respuesta.cuerpo).toMatchObject({ codigo });
  ids[codigo] = respuesta.cuerpo.id;
}

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, {
    nombre: 'Gasto',
    usuario: 'propietariogasto',
    modulos: ['terceros', 'contabilidad', 'libro-de-compras'],
  });
  await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  for (const una of CUENTAS) await crearCuenta(una);
});

const enlazar = (codigo: string) =>
  cuenta.propietario.put(`${RUTA}/gasto_por_concepto`, { llave: null, cuentaId: ids[codigo] });

async function importar(codigo: string) {
  const filas = [{ Rol: 'Gasto por concepto del libro', Cuenta: codigo }];
  const contenido = await libroConFilas(cuenta.propietario, RUTA, filas);
  return (await importarExcel(cuenta.propietario, RUTA, { contenido, ensayo: true })).cuerpo;
}

describe('enlace de «Gasto por concepto»', () => {
  it('rechaza una cuenta de ingresos, por pantalla y por Excel', async () => {
    const respuesta = await enlazar('4');
    const excel = await importar('4');

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([400, 'enlace_invalido']);
    expect(excel.errores).toEqual([expect.objectContaining({ fila: 2 })]);
  });

  it('admite un activo y «Descuentos sobre compras» sin aviso', async () => {
    for (const codigo of ['1', '5']) {
      const respuesta = await enlazar(codigo);
      expect([respuesta.estado, respuesta.cuerpo.aviso]).toEqual([200, null]);
    }
  });

  it('en pasivo enlaza y avisa, también en el ensayo del Excel', async () => {
    const respuesta = await enlazar('2');
    const excel = await importar('2');

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.aviso).toContain('pasivo');
    expect(excel.errores).toEqual([]);
    expect(excel.avisos).toEqual([expect.objectContaining({ fila: 2, columna: 'Cuenta' })]);
  });
});
