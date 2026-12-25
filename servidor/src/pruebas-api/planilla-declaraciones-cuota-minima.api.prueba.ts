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
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';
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

interface Persona {
  cuenta: CuentaDePrueba;
  aprobador: ClienteApi;
  escenario: EscenarioDePlanilla;
}

/** Una finca con una persona afiliada de jornal que terminó el 31/03/2026. */
async function armarQuienSalio(usuario: string): Promise<Persona> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: `Cuota ${usuario}`,
    usuario,
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: usuario,
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  const escenario = await prepararPlanilla(cuenta, {
    jornalDelPuesto: '300',
    trabajador: { afiliadoIgss: true, numeroDeAfiliacion: '777001', motivoSinIgss: null },
  });
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: '2026-03-31',
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  return { cuenta, aprobador, escenario };
}

/** La semana `n` con un día de jornal por cada fecha, calculada y aprobada. */
async function aprobarSemana({ cuenta, aprobador, escenario }: Persona, n: number, fechas: string[]): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const novedades = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: fechas.map((fecha) => novedadDeDias(escenario, fecha)),
  });
  expect(novedades.estado, JSON.stringify(novedades.cuerpo)).toBeLessThan(300);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, APROBACION);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

async function anotarSuspension({ cuenta, escenario }: Persona): Promise<void> {
  const suspension = {
    trabajadorId: escenario.trabajadorId,
    fecha: '2026-03-27',
    clase: 'ausencia',
    motivoDeAusencia: 'suspension_igss',
    cantidad: '5',
    conceptoId: null,
  };
  const ausencia = await cuenta.propietario.post('/api/planilla/novedades/campo', { novedades: [suspension] });
  expect(ausencia.estado, JSON.stringify(ausencia.cuerpo)).toBeLessThan(300);
}

async function reingresar({ cuenta, escenario }: Persona, fechaDeInicio: string): Promise<void> {
  const ruta = `/api/planilla/trabajadores/${escenario.trabajadorId}`;
  const ficha = (await cuenta.propietario.get(ruta)).cuerpo;
  const alta = altaDeTrabajador(escenario, { condicion: { puestoId: ficha.condiciones[0].puestoId } });
  const reingreso = await cuenta.propietario.post(`${ruta}/relaciones`, {
    relacion: { ...alta.relacion, fechaDeInicio },
    condicion: alta.condicion,
  });
  expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
}

async function cuotaMinimaDeAbril({ cuenta }: Persona) {
  const preparada = await cuenta.propietario.post(RUTA_DE_DECLARACIONES, { mes: '2026-04-01' });
  expect(preparada.estado, JSON.stringify(preparada.cuerpo)).toBe(201);
  const detalle = await cuenta.propietario.get(`${RUTA_DE_DECLARACIONES}/${preparada.cuerpo.id}/cuota-minima`);
  return detalle.cuerpo.personas;
}

async function minimoDiario(): Promise<number> {
  const [minimo] = await comoPropietario<{ diario: string }>(
    `select s.diario from planilla.salarios_minimos s
       join planilla.circunscripciones c on c.circunscripcion = s.circunscripcion and c.departamento_codigo = '01'
      where s.actividad = 'agricola' and s.vigente_desde <= '2026-03-31' and c.vigente_desde <= '2026-03-31'
      order by s.vigente_desde desc, s.version desc, c.vigente_desde desc limit 1`,
    [],
  );
  return Number(minimo!.diario);
}

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

describe('la cuota mínima de quien salió antes de que empezara el mes declarado', () => {
  it('prepara abril con la base de sus días, sin ajuste, y marca la suspensión', async () => {
    const persona = await armarQuienSalio('propietariocuotaminima');
    await anotarSuspension(persona);
    await aprobarSemana(persona, 4, ['2026-03-31']);

    expect(await cuotaMinimaDeAbril(persona)).toEqual([
      expect.objectContaining({
        diasDeRelacion: 2,
        base: ((await minimoDiario()) * 2).toFixed(2),
        ajuste: '0.00',
        revisar: ['suspension_en_el_mes'],
      }),
    ]);
  });
});

describe('la cuota mínima de quien sale el 31/03 y regresa el 10/04', () => {
  it('suma los días de las dos relaciones, cada uno una vez, y ninguno de los de fuera', async () => {
    const persona = await armarQuienSalio('propietarioreingreso');
    await aprobarSemana(persona, 4, ['2026-03-31']);
    await reingresar(persona, '2026-04-10');
    await aprobarSemana(persona, 5, ['2026-04-10', '2026-04-11']);
    // Abril pide sus cuatro semanas aprobadas para dar cifras.
    await aprobarSemana(persona, 6, ['2026-04-13', '2026-04-14', '2026-04-15', '2026-04-16', '2026-04-17']);
    await aprobarSemana(persona, 7, ['2026-04-20', '2026-04-21', '2026-04-22']);

    expect(await cuotaMinimaDeAbril(persona)).toEqual([
      expect.objectContaining({
        // El 30 y 31 de marzo, y del 10 al 26 de abril.
        diasDeRelacion: 19,
        base: ((await minimoDiario()) * 19).toFixed(2),
        ajuste: '0.00',
      }),
    ]);
  });
});
