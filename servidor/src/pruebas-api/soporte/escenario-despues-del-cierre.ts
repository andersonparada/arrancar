import { expect } from 'vitest';
import { consultar } from './escenario-de-documentos.js';
import { partida, prepararEscenarioDeEstados, type EscenarioDeEstados } from './escenario-de-estados-api.js';
import type { EntornoApi } from './entorno-api.js';

const RUTA_DE_PARTIDAS = '/api/contabilidad/partidas';

const patrimonio = (codigo: string, nombre: string, rubro: string) => ({
  codigo,
  nombre,
  tipo: 'balance',
  naturaleza: 'acreedora',
  rubro,
  claseDeFlujo: rubro === 'capital' ? 'financiamiento' : 'operacion',
  esDeDetalle: true,
});

/** `[código, debe, haber]`. */
type LineaPorCodigo = [string, string, string];

/** Las cuentas 3.2 Resultado del ejercicio, 3.3 Resultados acumulados, 3.4 Retiros y 3.5 Reservas. */
export async function crearCuentasDelPatrimonio(escenario: EscenarioDeEstados): Promise<void> {
  for (const definicion of [
    patrimonio('3.2', 'Resultado del ejercicio', 'resultado_del_ejercicio'),
    patrimonio('3.3', 'Resultados acumulados', 'resultados_acumulados'),
    { ...patrimonio('3.4', 'Retiros del propietario', 'capital'), naturaleza: 'deudora' },
    patrimonio('3.5', 'Reserva legal', 'reservas'),
  ]) {
    const creada = await escenario.cuenta.propietario.post('/api/contabilidad/cuentas', definicion);
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    escenario.cuentas[definicion.codigo] = creada.cuerpo.id as string;
  }
}

/** Escribe y contabiliza una partida de varias líneas, dadas como `[código, debe, haber]`; devuelve su id. */
export async function partidaDeLineas(
  escenario: EscenarioDeEstados,
  datos: { fecha: string; glosa: string; lineas: LineaPorCodigo[]; tipo?: string },
): Promise<string> {
  const { propietario } = escenario.cuenta;
  const creada = await propietario.post(RUTA_DE_PARTIDAS, {
    tipo: datos.tipo ?? 'diario',
    fecha: datos.fecha,
    glosa: datos.glosa,
    referenciaDeRespaldo: 'Hoja de trabajo del contador',
    lineas: datos.lineas.map(([codigo, debe, haber]) => ({ cuentaId: escenario.cuentas[codigo], debe, haber })),
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const hecha = await propietario.post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
  return creada.cuerpo.id as string;
}

/**
 * La empresa de los estados más las cuentas del patrimonio, con retiros de Q8,000 en 2026. Todavía no ha cerrado ningún
 * año.
 */
export async function prepararEmpresaPorCerrar(entorno: EntornoApi, usuario: string): Promise<EscenarioDeEstados> {
  const escenario = await prepararEscenarioDeEstados(entorno, usuario);
  await crearCuentasDelPatrimonio(escenario);
  await partida(escenario, { tipo: 'diario', fecha: '2026-09-15', debe: '3.4', haber: '1.1', monto: '8000.00' });
  return escenario;
}

/**
 * La partida de cierre de un ejercicio. La escribirá el sistema (CA-8); mientras tanto se escribe como una corriente y el
 * dueño de la base la pasa al período 13.
 */
export async function cerrarEjercicio(
  escenario: EscenarioDeEstados,
  ejercicio: number,
  lineas: LineaPorCodigo[],
): Promise<void> {
  const id = await partidaDeLineas(escenario, {
    fecha: `${ejercicio}-12-31`,
    glosa: `Cierre del ejercicio ${ejercicio}`,
    lineas,
  });
  await consultar(
    `set session_replication_role = replica;
     update contabilidad.partidas set mes = 13, tipo = 'cierre' where id = '${id}'`,
  );
}

/** El cierre de 2026 (utilidad de Q21,000). */
export const cerrar2026 = (escenario: EscenarioDeEstados) =>
  cerrarEjercicio(escenario, 2026, [
    ['4.1', '50000.00', '0'],
    ['4.2', '0', '23000.00'],
    ['4.3', '0', '6000.00'],
    ['3.2', '0', '21000.00'],
  ]);

/** El traslado de 2026 en una individual: el resultado y los retiros van a Capital. */
export const trasladar2026 = (escenario: EscenarioDeEstados) =>
  partidaDeLineas(escenario, {
    fecha: '2027-02-15',
    glosa: 'Traslado del resultado del ejercicio 2026',
    lineas: [
      ['3.2', '21000.00', '0'],
      ['3.4', '0', '8000.00'],
      ['3.1', '0', '13000.00'],
    ],
  });
