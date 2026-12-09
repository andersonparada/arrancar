import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const RUTA = '/api/cultivos/labores';
const RUTA_DE_PLANTACIONES = '/api/cultivos/plantaciones';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let tipoId = '';
let contador = 0;

const permisosDeCampo = [
  'cultivos.labores.ver',
  'cultivos.labores.crear',
  'cultivos.labores.anular',
  'cultivos.costos.ver',
  'cultivos.ciclos.ver',
  'cultivos.ciclos.crear',
  'empresas.localidades.ver',
  'empresas.localidades.crear',
  'empresas.tipos-de-localidad.ver',
  'parcelas.tipos-de-parcela.ver',
  'parcelas.parcelas.ver',
  'parcelas.parcelas.crear',
  'parcelas.mediciones.crear',
  'parcelas.usos.crear',
];

async function nuevoCicloDe(escena: EscenarioDeSiembras): Promise<string> {
  const usuario = escena.cuenta.propietario;
  const parcelaId = await crearParcelaSembrable(escena, { codigo: `RL-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await usuario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escena, parcelaId, { codigo: `RLC-${contador}` }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

async function nuevaPlantacion(): Promise<{ plantacionId: string; cicloId: string }> {
  const parcelaId = await crearParcelaSembrable(escenario, {
    codigo: `RL-${(contador += 1)}`,
    uso: 'cultivo_permanente',
  });
  const creada = await propietario.post(RUTA_DE_PLANTACIONES, {
    codigo: `RLP-${contador}`,
    nombre: 'Café de prueba',
    localidadId: escenario.localidadId,
    cultivoId: escenario.permanenteId,
    fechaDeSiembra: '2026-03-01',
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const plantacionId = creada.cuerpo.id as string;
  const [ciclo] = await comoPropietario<{ id: string }>('select id from cultivos.ciclos where plantacion_id = $1', [
    plantacionId,
  ]);
  return { plantacionId, cicloId: ciclo!.id };
}

const cuerpoDeLabor = (cicloId: string, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-05-10',
  tipoDeLaborId: tipoId,
  jornales: '4',
  ...cambios,
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioreglaslabores');
  propietario = escenario.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  const tarifa = await entorno.soporte.put('/api/configuracion/cultivos.jornales.tarifa_diaria', {
    nivel: 'empresa',
    valor: 100,
  });
  expect(tarifa.estado).toBe(204);
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Mano de obra', orden: 1, activo: true });
  const tipo = await propietario.post('/api/cultivos/tipos-de-labor', {
    nombre: 'Chapeo',
    rubroId: rubro.cuerpo.id,
    aplicaInsumos: false,
    esCosecha: false,
    esTransformacion: false,
    activo: true,
  });
  tipoId = tipo.cuerpo.id as string;
});

describe('anular un ciclo con labores', () => {
  it('con una labor vigente no se anula; con la labor ya anulada, sí', async () => {
    const cicloId = await nuevoCicloDe(escenario);
    const labor = await propietario.post(RUTA, cuerpoDeLabor(cicloId));

    const conLabor = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/anular`, { motivo: 'Error' });
    await propietario.post(`${RUTA}/${labor.cuerpo.id}/anular`, { motivo: 'Se anotó por error' });
    const sinLabor = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/anular`, { motivo: 'Error' });

    expect(conLabor.estado).toBe(422);
    expect(conLabor.cuerpo.error.codigo).toBe('ciclo_con_movimientos');
    expect(sinLabor.estado, JSON.stringify(sinLabor.cuerpo)).toBe(200);
    expect(sinLabor.cuerpo.estado).toBe('anulado');
  });
});

describe('ciclo de formación de una plantación', () => {
  it('no se elimina ni se anula suelto: se elimina la plantación', async () => {
    const { cicloId } = await nuevaPlantacion();

    const eliminar = await propietario.delete(`${RUTA_DE_CICLOS}/${cicloId}`);
    const anular = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/anular`, { motivo: 'Prueba' });

    expect(eliminar.estado).toBe(422);
    expect(eliminar.cuerpo.error.codigo).toBe('formacion_de_plantacion_vigente');
    expect(anular.cuerpo.error.codigo).toBe('formacion_de_plantacion_vigente');
  });
});

describe('eliminar una plantación', () => {
  it('en formación y sin nada se elimina con su ciclo y deja rastro', async () => {
    const { plantacionId, cicloId } = await nuevaPlantacion();

    const eliminada = await propietario.delete(`${RUTA_DE_PLANTACIONES}/${plantacionId}`);
    const quedan = await comoPropietario('select 1 from cultivos.ciclos where id = $1', [cicloId]);

    expect(eliminada.estado, JSON.stringify(eliminada.cuerpo)).toBe(204);
    expect(quedan).toHaveLength(0);
    expect((await propietario.get(`${RUTA_DE_PLANTACIONES}/${plantacionId}`)).estado).toBe(404);
    expect((await auditoriaDe(plantacionId)).map((a) => a.accion)).toContain('eliminar');
  });

  it('con una labor en su formación no se elimina', async () => {
    const { plantacionId, cicloId } = await nuevaPlantacion();
    const labor = await propietario.post(RUTA, cuerpoDeLabor(cicloId));
    expect(labor.estado, JSON.stringify(labor.cuerpo)).toBe(201);

    const eliminada = await propietario.delete(`${RUTA_DE_PLANTACIONES}/${plantacionId}`);

    expect(eliminada.estado).toBe(422);
    expect(eliminada.cuerpo.error.codigo).toBe('plantacion_con_movimientos');
    expect((await propietario.get(`${RUTA_DE_PLANTACIONES}/${plantacionId}`)).estado).toBe(200);
  });

  it('ya en producción no se elimina', async () => {
    const { plantacionId } = await nuevaPlantacion();
    await comoPropietario(
      `update cultivos.plantaciones set estado = 'en_produccion', fecha_de_inicio_de_produccion = '2026-04-01' where id = $1`,
      [plantacionId],
    );

    const eliminada = await propietario.delete(`${RUTA_DE_PLANTACIONES}/${plantacionId}`);

    expect(eliminada.estado).toBe(422);
    expect(eliminada.cuerpo.error.codigo).toBe('plantacion_con_movimientos');
  });
});

describe('labores y costos con alcance por localidad', () => {
  let encargado: ClienteApi;
  let cicloAjeno: string;
  let laborAjena: string;

  beforeAll(async () => {
    encargado = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Encargado',
      apellidos: 'Delaslabores',
      permisos: permisosDeCampo,
    });
    await crearLocalidadDePrueba(encargado, 'ENC-L1');
    cicloAjeno = await nuevoCicloDe(escenario);
    const labor = await propietario.post(RUTA, cuerpoDeLabor(cicloAjeno));
    laborAjena = labor.cuerpo.id as string;
  });

  it('quien no ve la localidad no ve la labor, su detalle ni el auxiliar del ciclo', async () => {
    const lista = await encargado.get(`${RUTA}?cicloId=${cicloAjeno}`);
    const una = await encargado.get(`${RUTA}/${laborAjena}`);
    const costos = await encargado.get(`${RUTA_DE_CICLOS}/${cicloAjeno}/costos`);

    expect(lista.cuerpo).toEqual([]);
    expect([una.estado, costos.estado]).toEqual([404, 404]);
  });

  it('no registra ni anula una labor en una localidad que no ve', async () => {
    const registrar = await encargado.post(RUTA, cuerpoDeLabor(cicloAjeno));
    const anular = await encargado.post(`${RUTA}/${laborAjena}/anular`, { motivo: 'Ajena' });

    expect([registrar.estado, anular.estado]).toEqual([404, 404]);
    expect((await propietario.get(`${RUTA}/${laborAjena}`)).cuerpo.estado).toBe('vigente');
  });

  it('otra cuenta tampoco ve la labor ni los costos', async () => {
    const ajeno = await armarEscenarioDeSiembras(entorno, 'propietarioajenolabores');

    const una = await ajeno.cuenta.propietario.get(`${RUTA}/${laborAjena}`);
    const costos = await ajeno.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${cicloAjeno}/costos`);

    expect([una.estado, costos.estado]).toEqual([404, 404]);
  });

  it('con costos.ver pero sin cambiar-tarifa no fija una tarifa distinta', async () => {
    const propia = { ...escenario, cuenta: { ...escenario.cuenta, propietario: encargado } };
    propia.localidadId = await crearLocalidadDePrueba(encargado, 'ENC-L2');
    const cicloId = await nuevoCicloDe(propia);

    const conTarifa = await encargado.post(RUTA, cuerpoDeLabor(cicloId, { tarifa: '150' }));
    const sinTarifa = await encargado.post(RUTA, cuerpoDeLabor(cicloId));

    expect(conTarifa.cuerpo.error.codigo).toBe('tarifa_sin_permiso');
    expect(sinTarifa.estado, JSON.stringify(sinTarifa.cuerpo)).toBe(201);
    expect(sinTarifa.cuerpo.tarifa).toBe('100.00');
  });
});
