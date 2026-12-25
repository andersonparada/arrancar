/**
 * BOLSA-DOBLE: un día ya anotado en Cultivos con sus jornales que se anota otra vez en «El día de la cuadrilla» como
 * trabajo común, para pagarlo, llega a la bolsa de la finca y al repartirla carga de nuevo a la siembra. No se impide:
 * se avisa a quien anota y a quien reparte, hasta que la oficina anule la labor de Cultivos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearAprobador } from './planilla-cambio-de-grupo.soporte.js';
import { correccion, corregir, guardado } from './planilla-dias-corregir.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';

const FECHA = '2026-05-11';
const MES = '2026-05-01';
const AL_DIA = 'jornales_ya_anotados_en_cultivos';
const AL_REPARTIR = 'bolsa_con_jornales_ya_anotados';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let cercos: string;
let laborDeCultivos: string;
let numero: string;
let delDia: { codigo: string; mensaje?: string }[];
let delDiaCorregido: { codigo: string }[];
let aprobador: Awaited<ReturnType<typeof crearAprobador>>;

async function formaDeTrabajoComun(): Promise<string> {
  const labor = await e.cuenta.propietario.post('/api/planilla/labores', {
    ...{ nombre: 'Cercos', destinoDelCosto: 'comun_del_campo', actividad: 'agricola' },
  });
  expect(labor.estado, JSON.stringify(labor.cuerpo)).toBe(201);
  const conForma = await e.cuenta.propietario.post(`/api/planilla/labores/${labor.cuerpo.id}/formas`, {
    ...{ forma: 'dia', usaJornalDeLaPersona: true },
  });
  return conForma.cuerpo.formas[0].id as string;
}

const cuerpoDe = (fecha: string, forma: string, personas: string[]) =>
  dias.cuerpoDelDia(e.escenario, {
    ...{ cuadrillaId: e.cuadrillaId, fecha, personas: personas.map((id) => dias.presente(id)) },
    tarjetas: [dias.tarjeta(forma, personas, { dondeTexto: 'Cercos' })],
  });

const anotar = (fecha: string, forma: string) =>
  guardado(e.cuenta.propietario, cuerpoDe(fecha, forma, e.gente.slice(0, 1)));

/** Se anota el día sin labor en Cultivos y, ya anotada, se le suma una persona. */
async function corregidoConOtraPersona() {
  const fecha = '2026-05-13';
  const { diaId } = await anotar(fecha, cercos);
  await enCultivos(fecha);
  const cuerpo = correccion(cuerpoDe(fecha, cercos, e.gente.slice(0, 2)));
  const corregida = await corregir(e.cuenta.propietario, diaId, cuerpo);
  expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
  return corregida.cuerpo.avisos as { codigo: string }[];
}

async function enCultivos(fecha: string) {
  const creada = await e.cuenta.propietario.post('/api/cultivos/labores', {
    ...{ cicloId: e.cicloId, fecha, tipoDeLaborId: e.tipoId, jornales: '1', tarifa: '130.00' },
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo as { id: string; numero: string };
}

async function aprobarSemana(semana: number) {
  const planillaId = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, semana)).id;
  const calculada = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

async function propuesta(mes = MES) {
  const ruta = `/api/cultivos/repartos/propuesta?localidadId=${e.escenario.localidadId}&mes=${mes}`;
  const { estado, cuerpo } = await e.cuenta.propietario.get(ruta);
  expect(estado, JSON.stringify(cuerpo)).toBe(200);
  return cuerpo as { saldoDeLaBolsa: string; avisos: { codigo: string; mensaje: string }[] };
}

const origenesDeLaSiembra = async () => {
  const { cuerpo } = await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}/costos`);
  return (cuerpo.filas as { origen: string }[]).map(({ origen }) => origen).sort();
};

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'bolsadoble');
  ({ id: laborDeCultivos, numero } = await enCultivos(FECHA));
  cercos = await formaDeTrabajoComun();
  delDia = (await anotar(FECHA, cercos)).avisos;
  delDiaCorregido = await corregidoConOtraPersona();
  aprobador = await crearAprobador(entorno, e.cuenta);
  await aprobarSemana(10);
}, 180_000);

describe('el mismo día en Cultivos y en El día de la cuadrilla', () => {
  it('avisa a quien anota, sin dinero, y guarda el día para pagarlo', () => {
    const aviso = delDia.find(({ codigo }) => codigo === AL_DIA);

    expect(aviso?.mensaje).toContain('11/05/2026');
    expect(aviso?.mensaje).toContain(numero);
    expect(aviso?.mensaje).not.toMatch(/Q\s?\d/);
  });

  it('también avisa al corregir el día', () => {
    expect(delDiaCorregido.map(({ codigo }) => codigo)).toContain(AL_DIA);
  });

  it('no avisa un día que no está anotado en Cultivos', async () => {
    const { avisos } = await anotar('2026-05-12', cercos);

    expect(avisos.map(({ codigo }) => codigo)).not.toContain(AL_DIA);
  });

  it('avisa antes de repartir la bolsa, y deja de avisar al anular la labor de Cultivos', async () => {
    const antes = await propuesta();

    expect(Number(antes.saldoDeLaBolsa)).toBeGreaterThan(0);
    const aviso = antes.avisos.find(({ codigo }) => codigo === AL_REPARTIR);
    expect(aviso?.mensaje).toContain(`${numero} (11/05/2026)`);
    expect(aviso?.mensaje).toContain('(13/05/2026)');
    expect(aviso?.mensaje).not.toMatch(/Q\s?\d/);

    const anulada = await e.cuenta.propietario.post(`/api/cultivos/labores/${laborDeCultivos}/anular`, {
      motivo: 'Ya va en El día de la cuadrilla',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const despues = (await propuesta()).avisos.find(({ codigo }) => codigo === AL_REPARTIR);
    expect(despues?.mensaje).not.toContain('(11/05/2026)');
  });
});

describe('sin atender el aviso', () => {
  it('la siembra recibe el mismo día dos veces: la labor de Cultivos y el reparto de la bolsa', async () => {
    await enCultivos(FECHA);
    const { cuerpo: rubros } = await e.cuenta.propietario.get('/api/cultivos/rubros');
    const reparto = await e.cuenta.propietario.post('/api/cultivos/repartos', {
      ...{ localidadId: e.escenario.localidadId, mes: MES, rubroId: rubros[0].id },
      lineas: [{ cicloId: e.cicloId, monto: (await propuesta()).saldoDeLaBolsa }],
    });

    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    expect(reparto.cuerpo.avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain(AL_REPARTIR);
    expect(await origenesDeLaSiembra()).toEqual(expect.arrayContaining(['jornales', 'reparto']));
  });
});

describe('una planilla aprobada después de repartir su mes', () => {
  const avisoDeJunio = async () => (await propuesta('2026-06-01')).avisos.find(({ codigo }) => codigo === AL_REPARTIR);

  it('avisa en el mes siguiente solo de lo que llegó a la bolsa después del reparto', async () => {
    expect(await avisoDeJunio()).toBeUndefined();
    await enCultivos('2026-05-18');
    await anotar('2026-05-18', cercos);
    await aprobarSemana(11);

    const aviso = await avisoDeJunio();

    expect(aviso?.mensaje).toContain('(18/05/2026)');
    expect(aviso?.mensaje).not.toContain('(11/05/2026)');
  });
});
