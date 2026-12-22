import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';

/** Las personas y sus finiquitos que usan las pruebas de los avisos del embargo (PL-8f, novena revisión). */
const FUENTE = 'Acuerdo de prueba avisos del embargo';
export const PAGO = '2026-04-30';
const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let otra: EscenarioDePlanilla;

/** Las personas que quedan listas antes de las pruebas: registrar embargos no cambia sus finiquitos. */
const personas = {} as Record<
  'porPagar' | 'pagada' | 'pagadaConReingreso' | 'porPagarConReingreso' | 'anteriorPorPagar' | 'reingresoTardio',
  { id: string; fin: string }
>;

export interface EscenaDeAvisos {
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  /** Otra localidad y grupo, a donde reingresa una de las personas. */
  otra: EscenarioDePlanilla;
  personas: typeof personas;
  nuevoTrabajador: () => Promise<string>;
}

export async function limpiarEscenaDeAvisos(): Promise<void> {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
}

async function prepararCifra(entorno: ReturnType<typeof usarEntornoApi>): Promise<void> {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
}

const crearAprobador = (entorno: ReturnType<typeof usarEntornoApi>): Promise<ClienteApi> =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De los avisos',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });

export async function prepararEscenaDeAvisos(entorno: ReturnType<typeof usarEntornoApi>): Promise<EscenaDeAvisos> {
  await prepararCifra(entorno);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Avisos del embargo',
    usuario: 'propietarioavisosembargo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearAprobador(entorno);
  otra = (await prepararEscenario(cuenta)) as EscenarioDePlanilla;
  await prepararLasPersonas();

  return { cuenta, escenario, otra, personas, nuevoTrabajador };
}

/** Todas terminan en la primera semana; la que ya se pagó dos veces termina otra vez el 20 de abril. */
async function prepararLasPersonas(): Promise<void> {
  const fines = {
    porPagar: '2026-03-03',
    pagada: '2026-03-04',
    pagadaConReingreso: '2026-03-05',
    porPagarConReingreso: '2026-03-06',
    anteriorPorPagar: '2026-03-07',
    reingresoTardio: '2026-03-08',
  } as const;
  for (const [nombre, fin] of Object.entries(fines) as [keyof typeof personas, string][]) {
    const id = await nuevoTrabajador();
    await terminar(id, fin);
    personas[nombre] = { id, fin };
  }
  await ordinaria(0, Object.values(personas));
  for (const nombre of ['porPagar', 'porPagarConReingreso', 'anteriorPorPagar'] as const) {
    await finiquito(personas[nombre].fin);
  }
  for (const nombre of ['pagada', 'pagadaConReingreso', 'reingresoTardio'] as const) {
    await finiquito(personas[nombre].fin, true);
  }
  await reingresar(personas.pagadaConReingreso.id, '2026-04-01');
  await reingresar(personas.porPagarConReingreso.id, '2026-04-01', otra);
  await reingresar(personas.anteriorPorPagar.id, '2026-04-01');
  await reingresar(personas.reingresoTardio.id, '2026-06-01');
  const { id } = personas.anteriorPorPagar;
  await terminar(id, '2026-04-20');
  await ordinaria(7, [{ id }], '2026-04-20');
  await finiquito('2026-04-20', true);
}

/** La ordinaria de la semana `n`, con un día de jornal de cada persona, calculada y aprobada. */
async function ordinaria(n: number, quienes: { id: string }[], fecha = '2026-03-02'): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const novedades = quienes.map(({ id }) => novedadDeDias({ ...escenario, trabajadorId: id }, fecha));
  const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
  expect((await cuenta.propietario.post(`${ruta}/novedades`, { novedades })).estado).toBe(201);
  await cuenta.propietario.post(`${ruta}/calcular`, {});
  const aprobada = await aprobador.post(`${ruta}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

async function nuevoTrabajador(): Promise<string> {
  const alta = await cuenta.propietario.post(
    RUTA_DE_TRABAJADORES,
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador.id as string;
}

async function terminar(id: string, fechaDeFin: string): Promise<void> {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${id}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function reingresar(id: string, desde: string, donde = escenario): Promise<void> {
  const alta = altaDeTrabajador(donde);
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${id}/relaciones`, {
    relacion: {
      ...alta.relacion,
      fechaDeInicio: desde,
      fechaDeFinEstimada: '2026-12-15',
      antiguedadDesde: desde,
      motivoDeLaAntiguedad: 'Contrato de temporada nuevo, sin continuidad',
    },
    condicion: { ...alta.condicion, vigenteDesde: desde },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** El finiquito aprobado de quien terminó ese día y, si se pide, pagado en `PAGO`. */
async function finiquito(fin: string, pagado = false): Promise<void> {
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: fin,
    hasta: fin,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
  const calculada = await cuenta.propietario.post(`${ruta}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${ruta}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  if (pagado) await pagar(`${ruta}/recibos`);
}

async function pagar(rutaDeRecibos: string): Promise<void> {
  const [recibo] = (await cuenta.propietario.get(rutaDeRecibos)).cuerpo;
  const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    claveDeIdempotencia: randomUUID(),
    fecha: PAGO,
    recibos: [{ reciboId: recibo.id, constancia: 'huella' }],
    pagador: 'Encargada de la finca',
  });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
}
