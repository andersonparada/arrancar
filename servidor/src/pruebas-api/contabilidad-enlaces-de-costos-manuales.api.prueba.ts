/** CT-ORI-g, «Pruebas» 13: los rubros que admite cada procedencia de un costo manual, en pantalla y por Excel. */
import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/contabilidad/enlaces';
const ROL = 'costos_manuales_de_activos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
/** El código de la cuenta de cada rubro, y su id. */
const codigos: Record<string, string> = {};
const ids: Record<string, string> = {};
let nombres: Record<string, string> = {};

const RUBROS = [
  'efectivo',
  'otros_activos',
  'anticipos_a_proveedores',
  'proveedores',
  'cuentas_por_pagar_partes_relacionadas',
  'impuestos_por_pagar',
  'ingresos_diferidos',
  'otras_cuentas_por_pagar',
  'provisiones',
  'capital',
  'gastos_de_administracion',
  'otros_ingresos',
];

/** Cuentas aparte para lo que cuadra otro módulo: la de Cuentas por pagar y la de la puente. */
const CUADRADAS = { proveedores: ['proveedores'], puente_compras_de_activos: ['otros_activos'] } as const;

async function crearCuenta(codigo: string, rubro: string): Promise<string> {
  const deResultados = rubro === 'gastos_de_administracion' || rubro === 'otros_ingresos';
  const creada = await cuenta.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: `${rubro} ${codigo}`, rubro, esDeDetalle: true },
    naturaleza: rubro === 'otros_ingresos' ? 'acreedora' : 'deudora',
    tipo: deResultados ? 'resultados' : 'balance',
    claseDeFlujo: rubro === 'efectivo' ? 'efectivo' : 'operacion',
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

beforeAll(async () => {
  const modulos = ['terceros', 'contabilidad', 'bancos', 'libro-de-compras', 'cuentas-por-pagar', 'activos-fijos'];
  cuenta = await empresaConInicio(entorno, { nombre: 'Procedencias', usuario: 'procedencias', modulos });
  const inicio = { fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' };
  await cuenta.propietario.put('/api/contabilidad/inicio', inicio);
  const mayor = { codigo: '1', nombre: 'Cuentas', tipo: 'balance', esDeDetalle: false, naturaleza: 'deudora' };
  await cuenta.propietario.post('/api/contabilidad/cuentas', mayor);
  await cuenta.propietario.post('/api/contabilidad/cuentas', {
    ...mayor,
    codigo: '2',
    tipo: 'resultados',
    nombre: 'Resultados',
  });
  for (const [indice, rubro] of RUBROS.entries()) {
    const deResultados = rubro === 'gastos_de_administracion' || rubro === 'otros_ingresos';
    codigos[rubro] = `${deResultados ? '2' : '1'}.1.${String(indice + 1).padStart(2, '0')}`;
  }
  for (const [codigo, tipo] of [['1.1', 'balance'] as const, ['2.1', 'resultados'] as const]) {
    const grupo = { ...mayor, codigo, tipo, nombre: `Grupo ${codigo}` };
    const creado = await cuenta.propietario.post('/api/contabilidad/cuentas', grupo);
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  }
  for (const rubro of RUBROS) ids[rubro] = await crearCuenta(codigos[rubro]!, rubro);
  const llaves = (await cuenta.propietario.get(`${RUTA}/llaves/${ROL}`)).cuerpo;
  nombres = Object.fromEntries(llaves.map((l: { llave: string; nombre: string }) => [l.llave, l.nombre]));
});

const TABLA: Record<string, { acepta: string[]; rechaza: string[] }> = {
  importacion: {
    acepta: ['impuestos_por_pagar', 'proveedores'],
    rechaza: ['efectivo', 'otros_ingresos', 'gastos_de_administracion'],
  },
  planilla_de_obra: {
    acepta: ['gastos_de_administracion', 'otros_activos'],
    rechaza: ['otros_ingresos', 'efectivo'],
  },
  compra_sin_factura: {
    acepta: ['otras_cuentas_por_pagar', 'anticipos_a_proveedores'],
    rechaza: ['impuestos_por_pagar', 'otros_ingresos', 'efectivo'],
  },
  aporte: { acepta: ['capital', 'cuentas_por_pagar_partes_relacionadas'], rechaza: ['otros_ingresos', 'proveedores'] },
  donacion_recibida: {
    acepta: ['otros_ingresos', 'ingresos_diferidos'],
    rechaza: ['gastos_de_administracion', 'capital'],
  },
  desmantelamiento: { acepta: ['provisiones'], rechaza: ['proveedores', 'otros_ingresos'] },
  otra: { acepta: ['efectivo', 'otros_ingresos'], rechaza: [] },
};

/** La ronda `n` de la tabla: una fila por procedencia que tenga un rubro en esa posición. */
const ronda = (cual: 'acepta' | 'rechaza', n: number) =>
  Object.entries(TABLA).flatMap(([llave, rubros]) => (rubros[cual][n] ? [[llave, rubros[cual][n]!] as const] : []));

async function importar(filas: ReadonlyArray<readonly [string, string]>, ensayo: boolean) {
  const contenido = await libroConFilas(
    cuenta.propietario,
    RUTA,
    filas.map(([llave, rubro]) => ({
      Rol: 'Costos de activos sin factura en el libro',
      Llave: nombres[llave],
      Cuenta: codigos[rubro],
    })),
  );
  return (await importarExcel(cuenta.propietario, RUTA, { contenido, ensayo })).cuerpo;
}

const filasConError = (resultado: { errores: Array<{ fila: number }> }) => resultado.errores.map(({ fila }) => fila);
const todas = (filas: readonly unknown[]) => filas.map((_, i) => i + 2);

const enlazar = (rol: string, rubro: string, llave: string | null = null) =>
  cuenta.propietario.put(`${RUTA}/${rol}`, { llave, cuentaId: ids[rubro] });

describe('las cuentas de cada procedencia', () => {
  it('en pantalla, cada rubro que no va se rechaza', async () => {
    for (const [llave, { rechaza }] of Object.entries(TABLA)) {
      for (const rubro of rechaza) {
        const respuesta = await enlazar(ROL, rubro, llave);
        expect([respuesta.estado, respuesta.cuerpo.error?.codigo], `${llave} ${rubro}`).toEqual([
          400,
          'enlace_invalido',
        ]);
      }
    }
  });

  it('por Excel se rechazan las mismas, fila por fila', async () => {
    for (const n of [0, 1, 2]) {
      const filas = ronda('rechaza', n);
      expect(filasConError(await importar(filas, true))).toEqual(todas(filas));
    }
  });

  it('por Excel se aceptan las suyas', async () => {
    for (const n of [0, 1]) {
      const resultado = await importar(ronda('acepta', n), false);
      expect(resultado.errores).toEqual([]);
      expect(resultado.guardado).toBe(true);
    }
  });

  it.each(Object.entries(CUADRADAS))('la cuenta de %s se rechaza en todas, también «otra»', async (rol, [rubro]) => {
    const codigo = rol === 'proveedores' ? '1.1.20' : '1.1.21';
    const id = await crearCuenta(codigo, rubro);
    expect((await cuenta.propietario.put(`${RUTA}/${rol}`, { llave: null, cuentaId: id })).estado).toBe(200);
    for (const llave of Object.keys(TABLA)) {
      const respuesta = await cuenta.propietario.put(`${RUTA}/${ROL}`, { llave, cuentaId: id });
      expect(respuesta.estado, llave).toBe(400);
    }
    codigos[rol] = codigo;
    const filas = Object.keys(TABLA).map((llave) => [llave, rol] as const);
    // Con la cuenta de `rol`: las siete filas fallan.
    expect(filasConError(await importar(filas, true))).toEqual(todas(filas));
  });
});
