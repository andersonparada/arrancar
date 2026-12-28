/**
 * GAN-LABOR por la API: el jornal de una labor «Con los animales» (destino Producción, sin siembra) va a «Mano de obra
 * de producción»; no entra al costo de ninguna siembra ni al trabajo común, aunque la misma persona trabaje ese día en
 * una siembra. No se anota en siembras ni queda como pendiente.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { creado, crearTipoDeCultivos, cuerpoDeLabor, revisionDe } from './planilla-alta-campo.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';

const LABORES = '/api/planilla/labores';
const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let contabilidad: ContabilidadDePlanilla;
let animales: { laborId: string; formaId: string };
let planillaId: string;
const cuentas = { enProceso: '', porAsignar: '', bolsa: '', produccion: '' };

async function enlazarCuentas(): Promise<void> {
  const propietario = e.cuenta.propietario;
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '3', nombre: 'Costos', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
  const cuenta = (codigo: string, nombre: string) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, rubro: 'otros_activos' });
  cuentas.enProceso = await cuenta('3.1', 'Cultivos en proceso');
  cuentas.porAsignar = await cuenta('3.2', 'Mano de obra por asignar');
  cuentas.bolsa = await cuenta('3.3', 'Trabajo común por distribuir');
  cuentas.produccion = await cuenta('3.4', 'Mano de obra de producción');
  await contabilidad.enlazar('cultivos_en_proceso', null, cuentas.enProceso);
  await contabilidad.enlazar('mano_de_obra_por_asignar', null, cuentas.porAsignar);
  await contabilidad.enlazar('costos_agricolas_por_distribuir', null, cuentas.bolsa);
  const ruta = '/api/contabilidad/enlaces/llaves/mano_de_obra_de_produccion';
  for (const { llave } of (await propietario.get(ruta)).cuerpo as { llave: string }[]) {
    await contabilidad.enlazar('mano_de_obra_de_produccion', llave, cuentas.produccion);
  }
}

const centavos = (monto: string) => Math.round(Number(monto) * 100);

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'laboranimales', [
    'activos-fijos',
    'bancos',
    'contabilidad',
    'ganaderia',
  ]);
  await cultivos.jornalesDePlanilla(e.cuenta);
  contabilidad = await armarContabilidadDePlanilla(entorno, e, { nombre: 'Animales' });
  await enlazarCuentas();
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('una labor con los animales', () => {
  it('se guarda con destino Producción y «Traer las labores» no la enlaza con una siembra', async () => {
    const propietario = e.cuenta.propietario;
    const cuerpo = cuerpoDeLabor('Chapeo de potreros', { destinoDelCosto: 'produccion' });
    const labor = await creado(propietario, LABORES, cuerpo);
    const forma = { forma: 'dia', usaJornalDeLaPersona: true };
    const conForma = await creado(propietario, `${LABORES}/${labor.id}/formas`, forma);
    animales = { laborId: labor.id, formaId: conForma.formas[0].id };
    const tipoId = await crearTipoDeCultivos(e, 'Chapeo de potreros');

    const traidas = await propietario.post(`${LABORES}/traer-de-cultivos`, {});

    expect(traidas.estado, JSON.stringify(traidas.cuerpo)).toBeLessThan(300);
    expect(traidas.cuerpo.saltadas).toEqual(['Chapeo de potreros']);
    const enlaces = (await propietario.get(`${LABORES}/en-cultivos`)).cuerpo;
    expect(enlaces.libres).toContainEqual(expect.objectContaining({ tipoDeLaborId: tipoId }));
    expect(enlaces.enlazadas).not.toContainEqual(expect.objectContaining({ laborId: labor.id }));
    expect((await propietario.get(`${LABORES}/${labor.id}`)).cuerpo.destinoDelCosto).toBe('produccion');
  });

  it('el día no la anota en una siembra', async () => {
    const [uno] = e.gente as [string];
    const lugar = cultivos.enLaSiembra(e.cicloId, e.lotes[0]);
    const cuerpo = dias.cuerpoDelDia(e.escenario, {
      ...{ cuadrillaId: e.cuadrillaId, fecha: '2026-05-11', personas: [dias.presente(uno)] },
      tarjetas: [dias.tarjeta(animales.formaId, [uno], { lugar })],
    });

    const respuesta = await e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('labor_sin_enlace_con_cultivos');
  });

  it('la misma persona hace papaya y animales el mismo día, sin avisos ni pendientes', async () => {
    const [uno, dos] = e.gente as [string, string];
    const lugar = cultivos.enLaSiembra(e.cicloId, e.lotes[0]);
    const cuerpo = dias.cuerpoDelDia(e.escenario, {
      ...{ cuadrillaId: e.cuadrillaId, fecha: '2026-05-11' },
      personas: [dias.presente(uno), dias.presente(dos)],
      tarjetas: [dias.tarjeta(e.deshije, [uno], { lugar }), dias.tarjeta(animales.formaId, [uno, dos], { orden: 2 })],
    });

    const respuesta = await e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(JSON.stringify(respuesta.cuerpo.avisos)).not.toMatch(/sin siembra|Cultivos|pendiente/i);
    planillaId = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10)).id;
    const calculo = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    expect((await revisionDe(e, planillaId)).laboresSinDestino).toEqual([]);
  });

  it('al aprobar va a «Mano de obra de producción» y no a la siembra ni al trabajo común', async () => {
    const aprobada = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada',
      motivoSinDocumento: 'Documentos en trámite',
      motivoDiasSinAnotar: 'Solo se probó un día',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const costos = (await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}/costos`)).cuerpo;
    const enSiembra = await saldoDeLaCuenta(cuentas.enProceso);
    const enProduccion = await saldoDeLaCuenta(cuentas.produccion);
    const filas = await comoPropietario<{ ciclo_id: string | null }>(
      'select ciclo_id from cultivos.costos_de_planilla where planilla_id = $1',
      [planillaId],
    );

    expect(filas).toEqual([{ ciclo_id: e.cicloId }]);
    expect(enSiembra).toBeGreaterThan(0);
    expect(enSiembra).toBe(centavos(costos.costoReal));
    expect(await saldoDeLaCuenta(cuentas.bolsa)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.porAsignar)).toBe(0);
    // Medio día de «uno» y el día de «dos»: con los animales va más que en la siembra, donde solo está medio día.
    expect(enProduccion).toBeGreaterThan(enSiembra);
  });
});
