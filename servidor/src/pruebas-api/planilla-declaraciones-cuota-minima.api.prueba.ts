import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  APROBACION,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DE_DECLARACIONES,
  inscribirEnElIgss,
} from './planilla-declaraciones.soporte.js';
import { prepararCifra } from './planilla-finiquito-dos-relaciones.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * PL-IGSS-MIN contra PostgreSQL: la semana del 30/03 al 05/04/2026 se declara en abril y la persona salió el 31/03, así
 * que ninguna relación suya toca abril. Antes estuvo suspendida por el IGSS desde el 27/03.
 */
const FUENTE = 'Acuerdo de prueba de la cuota mínima';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let escenario: EscenarioDePlanilla;

async function aprobarLaSemanaQueCruza(): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 4);
  const suspension = {
    trabajadorId: escenario.trabajadorId,
    fecha: '2026-03-27',
    clase: 'ausencia',
    motivoDeAusencia: 'suspension_igss',
    cantidad: '5',
    conceptoId: null,
  };
  const novedades = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: [novedadDeDias(escenario, '2026-03-31')],
  });
  expect(novedades.estado, JSON.stringify(novedades.cuerpo)).toBeLessThan(300);
  const ausencia = await cuenta.propietario.post('/api/planilla/novedades/campo', { novedades: [suspension] });
  expect(ausencia.estado, JSON.stringify(ausencia.cuerpo)).toBeLessThan(300);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, APROBACION);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cuota mínima',
    usuario: 'propietariocuotaminima',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De cuota minima',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  escenario = await prepararPlanilla(cuenta, {
    jornalDelPuesto: '300',
    trabajador: { afiliadoIgss: true, numeroDeAfiliacion: '777001', motivoSinIgss: null },
  });
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: '2026-03-31',
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  await aprobarLaSemanaQueCruza();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

describe('la cuota mínima de quien salió antes de que empezara el mes declarado', () => {
  it('prepara abril con la base de sus días, sin ajuste, y marca la suspensión', async () => {
    const preparada = await cuenta.propietario.post(RUTA_DE_DECLARACIONES, { mes: '2026-04-01' });
    expect(preparada.estado, JSON.stringify(preparada.cuerpo)).toBe(201);
    const [minimo] = await comoPropietario<{ diario: string }>(
      `select s.diario from planilla.salarios_minimos s
         join planilla.circunscripciones c on c.circunscripcion = s.circunscripcion and c.departamento_codigo = '01'
        where s.actividad = 'agricola' and s.vigente_desde <= '2026-03-31' and c.vigente_desde <= '2026-03-31'
        order by s.vigente_desde desc, s.version desc, c.vigente_desde desc limit 1`,
      [],
    );
    const detalle = await cuenta.propietario.get(`${RUTA_DE_DECLARACIONES}/${preparada.cuerpo.id}/cuota-minima`);
    expect(detalle.cuerpo.personas).toEqual([
      expect.objectContaining({
        diasDeRelacion: 2,
        base: (Number(minimo!.diario) * 2).toFixed(2),
        ajuste: '0.00',
        revisar: ['suspension_en_el_mes'],
      }),
    ]);
  });
});
