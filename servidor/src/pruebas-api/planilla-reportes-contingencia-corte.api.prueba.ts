/**
 * PL-12, contingencia como foto al corte: la relación que empieza después del corte no existe todavía, la que termina
 * después seguía vigente, el finiquito cuenta como aprobado solo desde su aprobación, los días sin DPI son del año
 * calendario, las altas sin documento se avisan y la nota de menores dice por qué no hay avisos.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { RUTA_DE_CONTINGENCIA, altaDePersona, type PersonaDePrueba } from './planilla-reportes-contingencia.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de contingencia al corte';
const FIN = '2026-03-06';
const FECHAS = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];

interface Fila {
  aviso: string;
  trabajador: string | null;
  detalle: string;
}

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let terminada: PersonaDePrueba;
let futura: PersonaDePrueba;
let sinDpi: PersonaDePrueba;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Contingencia al corte',
    usuario: 'propietariocorte',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del corte',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  const [nombre] = await comoPropietario<{ nombre: string }>(
    `select te.nombre_mostrar as nombre from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id where t.id = $1`,
    [escenario.trabajadorId],
  );
  terminada = { trabajadorId: escenario.trabajadorId, nombre: nombre!.nombre };
  futura = await altaDePersona(cuenta, {
    escenario,
    cambios: { relacion: { fechaDeInicio: '2026-11-02', fechaDeFinEstimada: '2027-03-31' } },
  });
  await altaSinDpi();
  await liquidarLaPrimeraRelacion();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

/** Una persona sin DPI dada de alta: queda con datos incompletos. */
async function altaSinDpi(): Promise<void> {
  const terceroId = await nuevaPersona(cuenta, { dpi: null });
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId }),
  );
  if (alta.estado !== 201) throw new Error(`Alta sin DPI: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  sinDpi = { trabajadorId: alta.cuerpo.trabajador.id as string, nombre: '' };
}

/** Termina la relación del escenario, le aprueba una planilla ordinaria y su finiquito, y lo fecha el 1 de septiembre. */
async function liquidarLaPrimeraRelacion(): Promise<void> {
  await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    constaPorEscrito: true,
    fechaDeFin: FIN,
    causaDeFin: 'renuncia',
  });
  const ordinaria = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/novedades`, {
    novedades: FECHAS.map((fecha) => novedadDeDias(escenario, fecha)),
  });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/calcular`, {});
  const motivo = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
  expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/aprobar`, motivo)).estado).toBe(200);
  const finiquito = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquito.cuerpo.id}/calcular`, {});
  const aprobado = await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquito.cuerpo.id}/aprobar`, motivo);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  await comoPropietario(
    `set session_replication_role = replica;
     update planilla.planillas set aprobada_en = '2026-09-01T18:00:00Z' where id = '${finiquito.cuerpo.id}';
     update planilla.recibos set dias_pagados = 5, sin_documento = true where planilla_id = '${ordinaria.id}'`,
    [],
  );
}

const leer = async (hasta: string, desde = '2026-01-01'): Promise<Fila[]> => {
  const respuesta = await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}?desde=${desde}&hasta=${hasta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.filas as Fila[];
};
const avisosDe = (filas: Fila[], persona: PersonaDePrueba) =>
  filas.filter(({ trabajador }) => trabajador === persona.nombre).flatMap(({ aviso }) => aviso.split(', '));

describe('la relación al corte', () => {
  it('la que termina después del corte seguía vigente: no sale terminada ni sin finiquito', async () => {
    const antes = await leer('2026-02-28');
    const despues = await leer('2026-08-31');

    expect(avisosDe(antes, terminada)).not.toContain('relacion_terminada_sin_finiquito');
    expect(avisosDe(despues, terminada)).toContain('relacion_terminada_sin_finiquito');
  });

  it('la que empieza después del corte todavía no existe (no avisa sin actividad); con un corte posterior sí', async () => {
    expect(avisosDe(await leer('2026-08-31'), futura)).not.toContain('relacion_sin_actividad');
    expect(avisosDe(await leer('2026-12-14'), futura)).toContain('relacion_sin_actividad');
  });

  it('el finiquito aprobado el 1 de septiembre no cuenta como aprobado antes de esa fecha', async () => {
    const enAgosto = await leer('2026-08-31');
    const enSeptiembre = await leer('2026-09-30');

    expect(avisosDe(enAgosto, terminada)).toContain('relacion_terminada_sin_finiquito');
    expect(avisosDe(enAgosto, terminada)).not.toContain('finiquito_sin_pagar');
    expect(avisosDe(enSeptiembre, terminada)).toContain('finiquito_sin_pagar');
    expect(avisosDe(enSeptiembre, terminada)).not.toContain('relacion_terminada_sin_finiquito');
  });
});

describe('documento de las personas', () => {
  it('los días pagados sin DPI son del año calendario del corte, aunque el período pedido sea más corto', async () => {
    const filas = await leer('2026-12-14', '2026-11-01');
    const fila = filas.find(
      ({ aviso, trabajador }) => aviso === 'dias_pagados_sin_dpi' && trabajador === terminada.nombre,
    );

    expect(fila?.detalle).toContain('5.00 días pagados sin DPI en el año');
    expect(fila?.detalle).toContain('30 días por año');
  });

  it('suma el aviso de las altas sin documento, con el número de personas y la remisión a «Datos incompletos»', async () => {
    const filas = await leer('2026-12-14');
    const aviso = filas.find(({ aviso: codigo }) => codigo === 'altas_sin_documento');

    expect(aviso?.detalle).toContain('1 persona(s)');
    expect(aviso?.detalle).toContain('Datos incompletos');
    expect(sinDpi.trabajadorId).toBeTruthy();
  });
});

describe('notas del reporte', () => {
  it('dice por qué no hay avisos de menores, con P-13', async () => {
    const respuesta = await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}?desde=2026-01-01&hasta=2026-12-14`);
    const notas = respuesta.cuerpo.notas.join(' ');

    expect(notas).toContain('La empresa no admite menores de 18 años (P-13); por eso no hay avisos de menores');
    expect(notas).not.toContain('no guarda ese dato');
  });
});
