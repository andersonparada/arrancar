import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

const MIGRACION = new URL('../modulos/planilla/migraciones/0095_salarios_minimos_2027.sql', import.meta.url);

/** `[actividad, circunscripción, diario, mensual]` de cada año. */
const CIFRAS = {
  '2026-12-31': [
    ['agricola', 1, '124.64', '3791.20'],
    ['agricola', 2, '119.21', '3625.89'],
    ['no_agricola', 1, '131.58', '4002.28'],
    ['no_agricola', 2, '125.49', '3816.90'],
    ['exportadora_maquila', 1, '112.10', '3409.73'],
    ['exportadora_maquila', 2, '105.90', '3221.10'],
  ],
  '2027-01-01': [
    ['agricola', 1, '132.12', '4018.67'],
    ['agricola', 2, '126.36', '3843.44'],
    ['no_agricola', 1, '142.11', '4322.46'],
    ['no_agricola', 2, '135.53', '4122.25'],
    ['exportadora_maquila', 1, '118.83', '3614.31'],
    ['exportadora_maquila', 2, '112.25', '3414.37'],
  ],
} as const;

const quitarCifraDePrueba = () =>
  comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);

afterAll(quitarCifraDePrueba);

beforeAll(async () => {
  // La provisión fiscal de la indemnización no viene en la semilla y el cálculo la pide.
  await quitarCifraDePrueba();
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Mínimos 2027',
    usuario: 'propietariominimos',
    modulos: ['terceros', 'planilla'],
  });
  // Q125 al día: cubre el mínimo agrícola de 2026 (Q124.64 en la circunscripción 1) y no el de 2027 (Q132.12).
  escenario = await prepararPlanilla(cuenta, {
    jornalDelPuesto: '125',
    relacion: { fechaDeFinEstimada: '2027-06-30' },
  });
});

describe('salarios mínimos de 2027', () => {
  it.each(Object.entries(CIFRAS))('el %s rigen las seis cifras de su año', async (fecha, esperadas) => {
    const respuesta = await cuenta.propietario.get(`/api/planilla/parametros/salarios-minimos?fecha=${fecha}`);

    const leidas = respuesta.cuerpo.map((m: Record<string, unknown>) => [
      m.actividad,
      m.circunscripcion,
      m.diario,
      m.mensual,
    ]);
    expect(leidas).toHaveLength(6);
    expect(leidas).toEqual(expect.arrayContaining(esperadas.map((fila) => [...fila])));
  });

  it('la migración respeta la fila que soporte ya cargó a mano y completa las otras cinco', async () => {
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query(`delete from planilla.salarios_minimos where vigente_desde = '2027-01-01'`);
      await conexion.query(
        `insert into planilla.salarios_minimos (actividad, circunscripcion, vigente_desde, version, diario, mensual, fuente)
         values ('agricola', 1, '2027-01-01', 1, 1, 30, 'cargada a mano')`,
      );
      await conexion.query(await readFile(MIGRACION, 'utf8'));

      const { rows } = await conexion.query(
        `select fuente = 'cargada a mano' as a_mano, diario from planilla.salarios_minimos
          where vigente_desde = '2027-01-01' order by actividad, circunscripcion`,
      );
      expect(rows).toHaveLength(6);
      expect(rows.filter((fila) => fila.a_mano)).toEqual([{ a_mano: true, diario: '1.00' }]);
    } finally {
      await conexion.query('rollback');
      await conexion.end();
    }
  });
});

/** Los avisos del recibo de la semana `n` del soporte (42 es la del 21 al 27-12-2026), con esos días trabajados. */
async function avisosDeLaSemana(n: number, dias: string[]): Promise<string[]> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
  const novedades = dias.map((fecha) => novedadDeDias(escenario, fecha));
  const registro = await cuenta.propietario.post(`${ruta}/novedades`, { novedades });
  if (registro.estado !== 201) throw new Error(`Novedades: ${registro.estado} ${JSON.stringify(registro.cuerpo)}`);
  const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(`Cálculo: ${calculo.estado} ${JSON.stringify(calculo.cuerpo)}`);
  const recibos = await cuenta.propietario.get(`${ruta}/recibos`);
  return recibos.cuerpo[0].avisos.map((aviso: { codigo: string }) => aviso.codigo);
}

describe('el mínimo de un período que cruza el año', () => {
  it('antes del cambio de año se compara con la cifra de 2026', async () => {
    const avisos = await avisosDeLaSemana(42, ['2026-12-21', '2026-12-22', '2026-12-23']);

    expect(avisos).not.toContain('salario_bajo_el_minimo');
  });

  // Comportamiento actual, pendiente de PL-DIA: el cálculo usa una sola cifra, la vigente al último día del período
  // (`fechaDeDevengo`), así que los días de diciembre de esta semana también se comparan con la de 2027.
  it('una semana del 28-12-2026 al 3-1-2027 compara también diciembre con la cifra de 2027', async () => {
    const avisos = await avisosDeLaSemana(43, ['2026-12-28', '2026-12-29', '2026-12-30']);

    expect(avisos).toContain('salario_bajo_el_minimo');
  });
});
