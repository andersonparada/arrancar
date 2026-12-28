/**
 * GOCE-1b: ajustar a mano la línea antes de aprobar no cambia quién la pagó: lo de la condición no se vuelve a pagar con un
 * goce, y el jornal anotado sigue saliendo de la novedad y lo admite.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import {
  aprobar,
  calcularBien,
  FORMAS,
  ordinaria,
  personaDe,
  registrar,
} from './planilla-vacaciones-formas.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const DIAS_PAGADOS = 'goce_en_dias_pagados';
const AJUSTADAS = [
  { nombre: 'el monto fijo que no se prorratea', codigo: 'SALARIO_3', monto: '680.00', respuesta: DIAS_PAGADOS },
  { nombre: 'el monto por mes', codigo: 'SALARIO_4', monto: '390.00', respuesta: DIAS_PAGADOS },
  { nombre: 'el jornal por los días anotados', codigo: 'JORNAL', monto: '300.00', respuesta: null },
].map((caso) => {
  const indice = FORMAS.findIndex(({ nombre }) => nombre === caso.nombre);
  return { ...caso, forma: { ...FORMAS[indice]!, indice } };
});

const CANTIDAD_FIJA = FORMAS.find(({ nombre }) => nombre === 'por día con cantidad fija')!;

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let contabilidad: ContabilidadDePlanilla;
const personas: EscenarioDePlanilla[] = [];

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Goces ajustados', usuario: 'propietarioajustes', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  for (const { forma } of AJUSTADAS) personas.push(await personaDe(cuenta, forma));
  // La del permiso: otro jornalero con el jornal del puesto.
  personas.push(await personaDe(cuenta, { ...AJUSTADAS[2]!.forma, indice: 40 }));
  // La de la cantidad fija a la que después se le quita la cantidad.
  personas.push(await personaDe(cuenta, { ...CANTIDAD_FIJA, indice: 41 }));
  const datos = { cuenta, escenario: personas[0]! };
  contabilidad = await armarContabilidadDePlanilla(entorno, datos, { nombre: 'Ajustes' });
}, 180_000);

/** Cambia a mano el monto de la línea `codigo` (la de ese origen) del único recibo de la planilla. */
async function ajustar(
  planillaId: string,
  { codigo, monto, origen }: { codigo: string; monto: string; origen?: string },
): Promise<void> {
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  const linea = recibo.lineas.find(
    (l: { codigo: string; origen: string }) => l.codigo === codigo && (origen === undefined || l.origen === origen),
  );
  const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${linea.id}`;
  const respuesta = await cuenta.propietario.patch(ruta, { monto, motivo: 'Así se acordó' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

describe.each(AJUSTADAS.map((caso, orden) => ({ ...caso, orden })))('$nombre con la línea ajustada a mano', (caso) => {
  it(`el goce de esos días ${caso.respuesta === null ? 'se admite' : 'no vuelve a pagarlos'}`, async () => {
    const persona = personas[caso.orden]!;
    const planillaId = await ordinaria(cuenta, persona, { forma: caso.forma, n: 0 });
    await calcularBien(cuenta, planillaId);
    await ajustar(planillaId, caso);
    await aprobar(contabilidad, planillaId);

    expect(await registrar(cuenta, persona, { primerDia: '2026-03-05' })).toBe(caso.respuesta);
  });
});

describe('el permiso con goce de un jornalero ajustado a mano', () => {
  it('solo pagó su día: el goce de otros días de la semana se admite', async () => {
    const persona = personas[AJUSTADAS.length]!;
    const permiso = { clase: 'ausencia', motivoDeAusencia: 'permiso_con_goce', conceptoId: null };
    const novedades = [novedadDeDias(persona, '2026-03-02'), { ...novedadDeDias(persona, '2026-03-03'), ...permiso }];
    const anotadas = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades });
    expect(anotadas.estado, JSON.stringify(anotadas.cuerpo)).toBeLessThan(300);
    const { id } = await crearPlanillaDeLaSemana(cuenta, persona, 0);
    await calcularBien(cuenta, id);
    await ajustar(id, { codigo: 'JORNAL', monto: '90.00', origen: 'sistema' });
    await aprobar(contabilidad, id);

    expect(await registrar(cuenta, persona, { primerDia: '2026-03-05' })).toBe(null);
  });
});

/** Una condición nueva desde `vigenteDesde` igual a la que rige, pero sin la cantidad en sus conceptos. */
async function quitarLaCantidad(persona: EscenarioDePlanilla, vigenteDesde: string): Promise<void> {
  const ruta = `/api/planilla/trabajadores/${persona.trabajadorId}`;
  const [actual] = (await cuenta.propietario.get(ruta)).cuerpo.condiciones;
  const conceptos = actual.conceptos.map(({ conceptoId, valor }: { conceptoId: string; valor: string | null }) => ({
    conceptoId,
    valor,
    cantidad: null,
    consentimientoEn: null,
  }));
  const base = altaDeTrabajador(persona, { condicion: { puestoId: actual.puestoId, ajustes: {}, conceptos } });
  const respuesta = await cuenta.propietario.post(`${ruta}/condiciones`, { ...base.condicion, vigenteDesde });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}

describe('la cantidad fija ajustada a mano y quitada después de la condición', () => {
  it('la ordinaria ya pagó esos días: el goce no los vuelve a pagar', async () => {
    const persona = personas[AJUSTADAS.length + 1]!;
    const planillaId = await ordinaria(cuenta, persona, { forma: CANTIDAD_FIJA, n: 0 });
    await calcularBien(cuenta, planillaId);
    // Ajustada dos veces: el origen que se recuerda sigue siendo el de la condición.
    await ajustar(planillaId, { codigo: 'SALARIO_41', monto: '600.00' });
    await ajustar(planillaId, { codigo: 'SALARIO_41', monto: '610.00' });
    await aprobar(contabilidad, planillaId);
    expect(await registrar(cuenta, persona, { primerDia: '2026-03-05' })).toBe('goce_no_se_rebaja');

    await quitarLaCantidad(persona, '2026-03-04');

    expect(await registrar(cuenta, persona, { primerDia: '2026-03-05' })).toBe(DIAS_PAGADOS);
  });
});
