/**
 * COSTO-ANULADO por la API: una planilla de mayo anulada después y rehecha no dobla la bolsa de mayo, y entre el
 * devengo y la anulación el auxiliar de Cultivos sigue igual que el Mayor, en la siembra y en la bolsa.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import { mediador, preguntarACultivos } from './soporte/escenario-de-carga-inicial-de-cultivos.js';

const CORTE = '2026-05-31';
const ROLES = [
  'cultivos_en_proceso',
  'plantaciones_en_formacion',
  'mano_de_obra_por_asignar',
  'costos_agricolas_por_distribuir',
  'costos_agricolas_no_absorbidos',
];

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let contabilidad: ContabilidadDePlanilla;
let bolsaDeUna: string;
const cuentas: Record<string, string> = {};

async function enlazarCultivos(): Promise<void> {
  const propietario = e.cuenta.propietario;
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '3', nombre: 'Cultivos', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
  for (const [posicion, rol] of ROLES.entries()) {
    const cuenta = { codigo: `3.${posicion + 1}`, nombre: rol, rubro: 'otros_activos' as const };
    cuentas[rol] = await crearCuentaDeDetalle(propietario, cuenta);
    await contabilidad.enlazar(rol, null, cuentas[rol]!);
  }
}

/** Un lunes de mayo con deshije en el lote y trabajo común del campo. */
async function anotarElLunes(): Promise<void> {
  const { propietario } = e.cuenta;
  const labor = await propietario.post('/api/planilla/labores', {
    ...{ nombre: 'Cercos', destinoDelCosto: 'comun_del_campo', actividad: 'agricola' },
  });
  const forma = { forma: 'dia', usaJornalDeLaPersona: true };
  const conForma = await propietario.post(`/api/planilla/labores/${labor.cuerpo.id}/formas`, forma);
  const [uno, dos, tres] = e.gente as [string, string, string];
  const enElLote = dias.tarjeta(e.deshije, [uno, dos], { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) });
  const delCampo = dias.tarjeta(conForma.cuerpo.formas[0].id, [tres], { orden: 2, dondeTexto: 'Cercos' });
  const cuerpo = dias.cuerpoDelDia(e.escenario, {
    ...{ cuadrillaId: e.cuadrillaId, fecha: '2026-05-11', tarjetas: [enElLote, delCampo] },
    personas: [uno, dos, tres].map((id) => dias.presente(id)),
  });
  expect((await propietario.post(dias.RUTA_DE_DIAS, cuerpo)).estado).toBe(201);
}

async function planillaAprobada(): Promise<string> {
  const { id } = await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10);
  expect((await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {})).estado).toBe(200);
  const aprobada = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return id;
}

const propuestaDeMayo = async () => {
  const ruta = `/api/cultivos/repartos/propuesta?localidadId=${e.escenario.localidadId}&mes=2026-05-01`;
  const respuesta = await e.cuenta.propietario.get(ruta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

async function mayorAl(rol: string, fecha: string): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2::date`,
    [cuentas[rol], fecha],
  );
  return Number(fila!.saldo);
}

async function auxiliarAl(rol: string, fecha: string): Promise<number> {
  const escenario = { cuenta: e.cuenta } as EscenarioDeSiembras;
  const respuesta = await preguntarACultivos(escenario, (operador) =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
  );
  return respuesta!.lineas.filter((l) => l.rol === rol).reduce((suma, l) => suma + l.montoCentavos, 0);
}

async function exigirCuadre(): Promise<void> {
  for (const rol of ['cultivos_en_proceso', 'costos_agricolas_por_distribuir']) {
    expect(await auxiliarAl(rol, CORTE), rol).toBe(await mayorAl(rol, CORTE));
    expect(await auxiliarAl(rol, '2099-12-31'), rol).toBe(await mayorAl(rol, '2099-12-31'));
  }
}

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'costoanuladopl', ['activos-fijos', 'bancos', 'contabilidad']);
  await cultivos.jornalesDePlanilla(e.cuenta);
  contabilidad = await armarContabilidadDePlanilla(entorno, e, { nombre: 'Anulada' });
  await enlazarCultivos();
  await anotarElLunes();
  const primera = await planillaAprobada();
  bolsaDeUna = (await propuestaDeMayo()).saldoDeLaBolsa;
  const anulacion = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${primera}/anular`, {
    motivo: 'Se va a rehacer completa',
  });
  expect(anulacion.estado, JSON.stringify(anulacion.cuerpo)).toBe(200);
  await planillaAprobada();
}, 240_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('una planilla de mayo anulada después y rehecha', () => {
  it('la bolsa de mayo ofrece lo de una sola planilla', async () => {
    expect(Number(bolsaDeUna)).toBeGreaterThan(0);
    expect((await propuestaDeMayo()).saldoDeLaBolsa).toBe(bolsaDeUna);
  });

  it('entre el devengo y la anulación el auxiliar es igual al Mayor, en la siembra y en la bolsa', async () => {
    expect(await mayorAl('costos_agricolas_por_distribuir', CORTE)).toBe(Math.round(Number(bolsaDeUna) * 200));
    await exigirCuadre();
  });

  it('un reparto anulado sigue en el auxiliar de mayo, como en el Mayor', async () => {
    const { propietario } = e.cuenta;
    const rubros = (await propietario.get('/api/cultivos/rubros')).cuerpo as { id: string }[];
    const cuerpo = { localidadId: e.escenario.localidadId, mes: '2026-05-01', rubroId: rubros[0]!.id };
    const reparto = await propietario.post('/api/cultivos/repartos', cuerpo);
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    const ruta = `/api/cultivos/repartos/${reparto.cuerpo.id}/anular`;
    expect((await propietario.post(ruta, { motivo: 'Mes equivocado' })).estado).toBe(200);

    await exigirCuadre();
  });
});
