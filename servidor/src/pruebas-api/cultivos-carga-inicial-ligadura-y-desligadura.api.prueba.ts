/** CU-9, segunda revisión: ligar tras quitar el saldo de la formación y no desligar una plantación iniciada desde Cultivos. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import {
  CORTE,
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  crearPlantacion,
  crearRubro,
  fijarInicio,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { cargarSaldo as cargarActivo } from './soporte/escenario-de-saldos-de-activos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let rubroId = '';
let vehiculosId = '';

const ligar = (id: string, activoFijoId: string) =>
  propietario.post(`${RUTA_DE_PLANTACIONES}/${id}/ligar-activo`, {
    activoFijoId,
    fechaDeInicioDeProduccion: '2026-06-01',
  });
const cargarEnFormacion = (cicloId: string) =>
  propietario.post(rutaDeSaldo(cicloId), { fechaDeCorte: CORTE, renglones: [{ rubroId, monto: '900.00' }] });
const quitar = (cicloId: string) => propietario.post(`${rutaDeSaldo(cicloId)}/anular`, { motivo: 'Ya producía' });
const filasDe = async (cicloId: string) =>
  (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as unknown[];
const totalDeActivos = async () =>
  Number((await comoPropietario<{ n: string }>('select count(*) as n from activos_fijos.activos', []))[0]!.n);

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargaligadura', ['activos-fijos']);
  propietario = e.cuenta.propietario;
  rubroId = await crearRubro(e);
  await fijarInicio(e);
  vehiculosId = await claseDe(e.cuenta, 'Vehículos');
});

describe('ligar una plantación cuyo saldo de formación se quitó', () => {
  it('liga al activo existente sin crear otro activo ni mover costo', async () => {
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Papayera que ya producía' });
    expect((await cargarEnFormacion(plantacion.cicloId)).estado).toBe(200);
    expect((await quitar(plantacion.cicloId)).estado).toBe(200);
    const filasAntes = await filasDe(plantacion.cicloId);
    const activosAntes = await totalDeActivos();

    const ligada = await ligar(plantacion.id, activo.activoId);

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(200);
    expect(ligada.cuerpo).toMatchObject({ estado: 'en_produccion', activoFijoId: activo.activoId });
    expect(await filasDe(plantacion.cicloId)).toEqual(filasAntes);
    expect(await totalDeActivos()).toBe(activosAntes);
  });

  it('con el saldo vigente sigue rechazando', async () => {
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Otra papayera' });
    await cargarEnFormacion(plantacion.cicloId);

    const respuesta = await ligar(plantacion.id, activo.activoId);

    expect(respuesta.cuerpo.error.codigo).toBe('plantacion_con_costo_de_formacion');
  });
});

describe('lo que la ficha de la plantación ofrece', () => {
  const carga = async (id: string) => (await propietario.get(`${RUTA_DE_PLANTACIONES}/${id}/carga-inicial`)).cuerpo;

  it('en formación ofrece los activos libres; ligada, desligar, y el activo ya no se ofrece', async () => {
    const plantacion = await crearPlantacion(e);
    const otra = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Papayera de la loma' });

    const antes = await carga(plantacion.id);
    await ligar(plantacion.id, activo.activoId);
    const despues = await carga(plantacion.id);
    const delaOtra = await carga(otra.id);

    const ids = (lectura: { activos: { id: string }[] }) => lectura.activos.map(({ id }) => id);
    expect(antes).toMatchObject({ ligada: false, puedeLigar: true, puedeDesligar: false, motivoSinLigar: null });
    expect(ids(antes)).toContain(activo.activoId);
    expect(despues).toMatchObject({ ligada: true, puedeLigar: false, puedeDesligar: true, activos: null });
    expect(ids(delaOtra)).not.toContain(activo.activoId);
  });

  it('con costo en la formación dice por qué no se puede ligar', async () => {
    const plantacion = await crearPlantacion(e);
    await cargarEnFormacion(plantacion.cicloId);

    expect(await carga(plantacion.id)).toMatchObject({
      ...{ puedeLigar: false, activos: null },
      motivoSinLigar: { codigo: 'plantacion_con_costo_de_formacion' },
    });
  });
});
