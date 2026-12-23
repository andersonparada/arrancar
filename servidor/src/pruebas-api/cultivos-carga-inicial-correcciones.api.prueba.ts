/** Corregir la carga inicial de Cultivos (CU-9): corregir y quitar el saldo inicial y desligar el activo, solo con la carga abierta. */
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
  crearCicloDeMaiz,
  crearPlantacion,
  crearRubro,
  fijarInicio,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { cargarSaldo as cargarActivo, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let rubroA = '';
let rubroB = '';
let vehiculosId = '';

const renglon = (rubroId: string, monto: string) => ({ rubroId, monto });
const corregir = (cicloId: string, cuerpo: Record<string, unknown>, cliente = propietario) =>
  cliente.post(`${rutaDeSaldo(cicloId)}/corregir`, { fechaDeCorte: CORTE, motivo: 'Un cero de más', ...cuerpo });
const quitar = (cicloId: string, cliente = propietario) =>
  cliente.post(`${rutaDeSaldo(cicloId)}/anular`, { motivo: 'Era de otro ciclo' });
const desligar = (id: string, cliente = propietario) =>
  cliente.post(`${RUTA_DE_PLANTACIONES}/${id}/desligar-activo`, { motivo: 'Era otro activo' });
const ligar = (id: string, activoFijoId: string) =>
  propietario.post(`${RUTA_DE_PLANTACIONES}/${id}/ligar-activo`, {
    activoFijoId,
    fechaDeInicioDeProduccion: '2026-06-01',
  });
const cerrarLaCarga = () => propietario.post(rutaDeCarga(e.cuenta, 'cerrar'), { motivo: 'Prueba' });
const reabrirLaCarga = () => propietario.post(rutaDeCarga(e.cuenta, 'reabrir'), { motivo: 'Corregir lo cargado' });

async function cicloConSaldo(monto = '1500.00'): Promise<string> {
  const cicloId = await crearCicloDeMaiz(e);
  const cargado = await propietario.post(rutaDeSaldo(cicloId), {
    fechaDeCorte: CORTE,
    renglones: [renglon(rubroA, monto)],
  });
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
  return cicloId;
}

const filasDe = async (cicloId: string) =>
  ((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as Array<Record<string, any>>)
    .map((f) => [f.rubroId === rubroA ? 'A' : f.rubroId === rubroB ? 'B' : '?', f.monto, f.esReversa])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
const auditoriaDe = (recurso: string, accion: string, registroId: string) =>
  comoPropietario<{ motivo: string; anterior: any }>(
    `select motivo, anterior from core.auditoria where recurso = $1 and accion = $2 and registro_id = $3`,
    [recurso, accion, registroId],
  );

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargacorrecciones', ['activos-fijos']);
  propietario = e.cuenta.propietario;
  rubroA = await crearRubro(e);
  rubroB = await crearRubro(e);
  await fijarInicio(e);
  vehiculosId = await claseDe(e.cuenta, 'Vehículos');
});

describe('corregir el saldo inicial de un ciclo', () => {
  it('pone la fila contraria de lo vigente, agrega lo nuevo con su rubro y audita corregir con lo anterior y lo nuevo', async () => {
    const cicloId = await cicloConSaldo('15000.00');

    const respuesta = await corregir(cicloId, {
      fechaDeCorte: '2026-12-30',
      renglones: [renglon(rubroA, '1500.00'), renglon(rubroB, '20.00')],
    });
    const ciclo = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    const auditoria = await auditoriaDe('cultivos.ciclos', 'corregir', cicloId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ anterior: { total: '15000.00' }, nuevo: { total: '1520.00' } });
    expect(await filasDe(cicloId)).toEqual([
      ['A', '-15000.00', true],
      ['A', '1500.00', false],
      ['A', '15000.00', false],
      ['B', '20.00', false],
    ]);
    expect(ciclo.saldoInicialEn).toBe('2026-12-30');
    expect(auditoria).toEqual([expect.objectContaining({ motivo: 'Un cero de más' })]);
    expect(auditoria[0]!.anterior).toMatchObject({ anterior: { total: '15000.00' }, nuevo: { total: '1520.00' } });
  });

  it('exige motivo, un ciclo con saldo y que no haya salido costo', async () => {
    const sinSaldo = await crearCicloDeMaiz(e);
    const conSaldo = await cicloConSaldo();

    const sinMotivo = await corregir(conSaldo, { motivo: '  ', renglones: [renglon(rubroA, '1.00')] });
    const vacio = await corregir(sinSaldo, { renglones: [renglon(rubroA, '1.00')] });
    await comoPropietario(
      `insert into cultivos.costos_del_ciclo (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, origen, origen_id, monto, es_reversa)
       select empresa_id, id, localidad_id, '2027-02-01', '2027-02-01', 'cosecha', gen_random_uuid(), -10, false from cultivos.ciclos where id = $1`,
      [conSaldo],
    );
    const conMovimientos = await corregir(conSaldo, { renglones: [renglon(rubroA, '1.00')] });

    expect(sinMotivo.estado).toBe(400);
    expect(vacio.cuerpo.error.codigo).toBe('ciclo_sin_saldo_inicial');
    expect(conMovimientos.cuerpo.error.codigo).toBe('saldo_inicial_con_costo_salido');
  });
});

describe('quitar el saldo inicial de un ciclo', () => {
  it('pone filas contrarias, deja el ciclo sin corte y permite cargarlo de nuevo', async () => {
    const cicloId = await cicloConSaldo('99.00');

    const quitado = await quitar(cicloId);
    const ciclo = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    const otraVez = await quitar(cicloId);
    const recargado = await propietario.post(rutaDeSaldo(cicloId), {
      fechaDeCorte: CORTE,
      renglones: [renglon(rubroA, '50.00')],
    });

    expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBe(200);
    expect(quitado.cuerpo.total).toBe('99.00');
    expect(ciclo).toMatchObject({ saldoInicialEn: null, estado: 'planificado' });
    expect(costos.costoReal).toBe('0.00');
    expect(otraVez.cuerpo.error.codigo).toBe('ciclo_sin_saldo_inicial');
    expect(recargado.estado, JSON.stringify(recargado.cuerpo)).toBe(200);
    expect(await auditoriaDe('cultivos.ciclos', 'anular', cicloId)).toHaveLength(1);
  });
});

describe('desligar el activo de una plantación', () => {
  it('vuelve a formación, reabre su ciclo, no toca el activo y se puede ligar otro', async () => {
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal equivocado' });
    const otro = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal correcto' });
    await ligar(plantacion.id, activo.activoId);

    const respuesta = await desligar(plantacion.id);
    const ciclo = (await propietario.get(`${RUTA_DE_CICLOS}/${plantacion.cicloId}`)).cuerpo;
    const [delActivo] = await comoPropietario<{ estado: string }>(
      'select estado from activos_fijos.activos where id = $1',
      [activo.activoId],
    );
    const religada = await ligar(plantacion.id, otro.activoId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({
      estado: 'en_formacion',
      activoFijoId: null,
      fechaDeInicioDeProduccion: null,
    });
    expect(ciclo.estado).toBe('en_curso');
    expect(delActivo!.estado).not.toBe('dado_de_baja');
    expect(religada.estado, JSON.stringify(religada.cuerpo)).toBe(200);
    expect(await auditoriaDe('cultivos.plantaciones', 'corregir', plantacion.id)).toHaveLength(1);
  });

  it('una plantación que no está ligada o que ya tiene campañas no se desliga', async () => {
    const enFormacion = await crearPlantacion(e);
    const conCampana = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal con campaña' });
    await ligar(conCampana.id, activo.activoId);
    await comoPropietario(
      `insert into cultivos.ciclos (id, empresa_id, codigo, nombre, localidad_id, clase, cultivo_id, plantacion_id, fecha_de_siembra_planeada, estado)
       select gen_random_uuid(), empresa_id, 'CAMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), 'Campaña', localidad_id, 'campana',
         cultivo_id, plantacion_id, '2026-10-01', 'en_curso' from cultivos.ciclos where id = $1`,
      [conCampana.cicloId],
    );

    const sinLigar = await desligar(enFormacion.id);
    const campana = await desligar(conCampana.id);

    expect(sinLigar.cuerpo.error.codigo).toBe('plantacion_no_productiva');
    expect(campana.cuerpo.error.codigo).toBe('plantacion_con_campanas');
  });
});

describe('con la carga cerrada', () => {
  it('corregir, quitar y desligar se rechazan, y al reabrirla vuelven a valer sin haber revertido nada', async () => {
    const cicloId = await cicloConSaldo('300.00');
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal de la carga cerrada' });
    await ligar(plantacion.id, activo.activoId);
    const cierre = await cerrarLaCarga();
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const cerradas = [
      await corregir(cicloId, { renglones: [renglon(rubroA, '1.00')] }),
      await quitar(cicloId),
      await desligar(plantacion.id),
    ];
    const reabierta = await reabrirLaCarga();
    const ciclo = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    const quitado = await quitar(cicloId);

    expect(cerradas.map((r) => [r.estado, r.cuerpo.error.codigo])).toEqual(
      Array(3).fill([422, 'correccion_con_carga_cerrada']),
    );
    expect(cerradas[0]!.cuerpo.error.mensaje).toContain('en la contabilidad');
    expect(reabierta.estado, JSON.stringify(reabierta.cuerpo)).toBe(200);
    expect(ciclo.saldoInicialEn).toBe(CORTE);
    expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBe(200);
  });
});

describe('permisos de las correcciones', () => {
  it('sin costos.ver o sin cargar-saldo-inicial corregir y quitar son 403; desligar pide iniciar-produccion', async () => {
    const nuevo = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Correccion', permisos });
    const sinCostos = await nuevo('Sincostoscorr', ['cultivos.ciclos.cargar-saldo-inicial']);
    const sinCarga = await nuevo('Sincargacorr', ['cultivos.costos.ver', 'cultivos.ciclos.editar']);
    const sinIniciar = await nuevo('Sininiciarcorr', ['cultivos.plantaciones.ver']);
    const cicloId = await cicloConSaldo();

    const respuestas = [
      await corregir(cicloId, { renglones: [renglon(rubroA, '1.00')] }, sinCostos),
      await corregir(cicloId, { renglones: [renglon(rubroA, '1.00')] }, sinCarga),
      await quitar(cicloId, sinCostos),
      await quitar(cicloId, sinCarga),
      await desligar(crypto.randomUUID(), sinIniciar),
    ];

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
    expect(await filasDe(cicloId)).toEqual([['A', '1500.00', false]]);
  });
});
