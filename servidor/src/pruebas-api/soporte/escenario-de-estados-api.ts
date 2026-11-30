import { expect } from 'vitest';
import { empresaConInicio } from './apertura-por-api.js';
import type { EntornoApi } from './entorno-api.js';
import type { CuentaDePrueba } from './escenarios.js';

export const RUTA_DE_ESTADOS = '/api/contabilidad/reportes';
export const RUTA_DE_MARCOS = '/api/contabilidad/marcos';
const RUTA_DE_PARTIDAS = '/api/contabilidad/partidas';

export interface EscenarioDeEstados {
  cuenta: CuentaDePrueba;
  cuentas: Record<string, string>;
}

interface DefinicionDeCuenta {
  codigo: string;
  nombre: string;
  tipo: 'balance' | 'resultados';
  naturaleza: 'deudora' | 'acreedora';
  rubro?: string;
  claseDeFlujo?: string;
  corriente?: boolean;
}

const mayor = (codigo: string, nombre: string, tipo: 'balance' | 'resultados' = 'balance'): DefinicionDeCuenta => ({
  codigo,
  nombre,
  tipo,
  naturaleza: 'deudora',
});

/** Los cuatro grupos de la nomenclatura y las cuentas de detalle de una empresa pequeña. */
const NOMENCLATURA: DefinicionDeCuenta[] = [
  mayor('1', 'Activo'),
  mayor('2', 'Pasivo'),
  mayor('3', 'Patrimonio'),
  mayor('4', 'Resultados', 'resultados'),
  { ...mayor('1.1', 'Caja'), rubro: 'efectivo', claseDeFlujo: 'efectivo', corriente: true },
  { ...mayor('1.2', 'Clientes'), rubro: 'cuentas_por_cobrar', claseDeFlujo: 'operacion', corriente: true },
  { ...mayor('1.3', 'Equipo'), rubro: 'propiedad_planta_y_equipo', claseDeFlujo: 'inversion' },
  {
    ...mayor('1.4', 'Depreciación acumulada'),
    naturaleza: 'acreedora',
    rubro: 'propiedad_planta_y_equipo',
    claseDeFlujo: 'operacion',
  },
  {
    ...mayor('2.1', 'Proveedores'),
    naturaleza: 'acreedora',
    rubro: 'proveedores',
    claseDeFlujo: 'operacion',
    corriente: true,
  },
  {
    ...mayor('2.2', 'Préstamo bancario'),
    naturaleza: 'acreedora',
    rubro: 'prestamos_largo_plazo',
    claseDeFlujo: 'financiamiento',
  },
  { ...mayor('3.1', 'Capital'), naturaleza: 'acreedora', rubro: 'capital', claseDeFlujo: 'financiamiento' },
  { ...mayor('4.1', 'Ventas', 'resultados'), naturaleza: 'acreedora', rubro: 'ingresos_ordinarios' },
  { ...mayor('4.2', 'Gastos de administración', 'resultados'), rubro: 'gastos_de_administracion' },
  { ...mayor('4.3', 'Gasto por depreciación', 'resultados'), rubro: 'gastos_de_administracion' },
];

export async function crearCuentas(cuenta: CuentaDePrueba): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  for (const definicion of NOMENCLATURA) {
    const creada = await cuenta.propietario.post('/api/contabilidad/cuentas', {
      esDeDetalle: definicion.codigo.includes('.'),
      ...definicion,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    ids[definicion.codigo] = creada.cuerpo.id as string;
  }
  return ids;
}

/** Escribe y contabiliza una partida manual de dos líneas: lo que se debita y lo que se acredita, por Q`monto`. */
export async function partida(
  escenario: EscenarioDeEstados,
  datos: { tipo: string; fecha: string; debe: string; haber: string; monto: string },
) {
  const { propietario } = escenario.cuenta;
  const { cuentas } = escenario;
  const creada = await propietario.post(RUTA_DE_PARTIDAS, {
    tipo: datos.tipo,
    fecha: datos.fecha,
    glosa: `Partida del ${datos.fecha}`,
    referenciaDeRespaldo: 'Hoja de trabajo del contador',
    lineas: [
      { cuentaId: cuentas[datos.debe], debe: datos.monto, haber: '0' },
      { cuentaId: cuentas[datos.haber], debe: '0', haber: datos.monto },
    ],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const hecha = await propietario.post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
}

/**
 * Una empresa con la contabilidad iniciada el 1 de enero de 2026 y sus firmantes, la nomenclatura de arriba y, en 2026:
 * apertura de Q100,000 (caja contra capital), equipo por Q60,000, préstamo de Q20,000, venta a crédito de Q50,000,
 * gastos de Q20,000 y de Q3,000 (este a proveedores) y depreciación de Q6,000. Al 31 de diciembre: caja 40,000; clientes
 * 50,000; equipo neto 54,000; pasivo 23,000; utilidad 21,000.
 */
export async function prepararEscenarioDeEstados(entorno: EntornoApi, usuario: string): Promise<EscenarioDeEstados> {
  const cuenta = await empresaConInicio(entorno, { nombre: usuario, usuario, modulos: ['terceros', 'contabilidad'] });
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    firmaRepresentante: 'Ana Pérez',
    firmaContador: 'Luis Gómez',
    registroDelContador: '1234',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const escenario = { cuenta, cuentas: await crearCuentas(cuenta) };
  const diario = (fecha: string, [debe, haber]: [string, string], monto: string) =>
    partida(escenario, { tipo: 'diario', fecha, debe, haber, monto });
  await partida(escenario, { tipo: 'apertura', fecha: '2026-01-01', debe: '1.1', haber: '3.1', monto: '100000.00' });
  await diario('2026-02-10', ['1.3', '1.1'], '60000.00');
  await diario('2026-03-01', ['1.1', '2.2'], '20000.00');
  await diario('2026-04-01', ['1.2', '4.1'], '50000.00');
  await diario('2026-05-01', ['4.2', '1.1'], '20000.00');
  await diario('2026-06-30', ['4.3', '1.4'], '6000.00');
  await diario('2026-08-01', ['4.2', '2.1'], '3000.00');
  return escenario;
}
