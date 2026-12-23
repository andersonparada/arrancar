import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * El día de descanso y el asueto de punta a punta (PL-DESC-a): Semana Santa de 2026 (jueves, viernes y sábado) con un
 * jornal de Q100 en actividad agrícola y el mínimo de Q124.64. Cada cifra de la decisión se prueba en el dominio.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

const CLAVE = '/api/configuracion/planilla.septimo.permiso_con_goce_acredita';
/** La quinta semana desde el 2 de marzo de 2026: del 30 de marzo al 5 de abril. */
const SEMANA_SANTA = 4;
const FUENTE = 'Acuerdo de prueba del descanso';

const quitarCifra = () => comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);

beforeAll(async () => {
  await quitarCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Descanso',
    usuario: 'propietariodescanso',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '100' });
});

afterAll(quitarCifra);

interface Recibo {
  lineas: { codigo: string; monto: string; cantidad: string | null }[];
  avisos: { codigo: string; detalle: string | null }[];
}

describe('séptimo en Semana Santa por API', () => {
  it('3 días y 3 asuetos pagan el séptimo completo, con los asuetos al mínimo', async () => {
    const planilla = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA_SANTA)).id;
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla}`;
    expect(semana(SEMANA_SANTA).desde).toBe('2026-03-30');
    const novedades = ['2026-03-30', '2026-03-31', '2026-04-01'].map((fecha) => novedadDeDias(escenario, fecha));
    expect((await cuenta.propietario.post(`${ruta}/novedades`, { novedades })).estado).toBe(201);
    const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);

    const recibo: Recibo = (await cuenta.propietario.get(`${ruta}/recibos`)).cuerpo[0];
    const de = (codigo: string) => recibo.lineas.filter((linea) => linea.codigo === codigo);

    expect(de('ASUETO').map(({ monto }) => monto)).toEqual(['124.64', '124.64', '124.64']);
    expect(de('SEPTIMO').map(({ monto, cantidad }) => [monto, cantidad])).toEqual([['124.64', '6.00']]);
    expect(recibo.avisos.filter(({ codigo }) => codigo === 'asueto_al_minimo').map(({ detalle }) => detalle)).toEqual([
      '2026-04-02',
      '2026-04-03',
      '2026-04-04',
    ]);
  });

  it('cambiar la variable del permiso con goce exige el motivo', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });

    const sinMotivo = await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor: false });
    const conMotivo = await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor: false, motivo: 'Criterio propio' });

    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBeLessThan(300);
  });
});
