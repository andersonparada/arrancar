import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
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
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let tipoId = '';
let contador = 0;
const DPI = '2345678130101';

async function nuevoCiclo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `DP-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `DPC-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

const cuerpoDeLabor = (cicloId: string, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-05-10',
  tipoDeLaborId: tipoId,
  jornales: '1',
  trabajadores: [{ nombre: 'Luis', dpi: DPI, jornales: '1' }],
  ...cambios,
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariodpilabores');
  propietario = escenario.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  await entorno.soporte.put('/api/configuracion/cultivos.jornales.tarifa_diaria', { nivel: 'empresa', valor: 100 });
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

const permisosDeLabores = [
  'cultivos.labores.ver',
  'cultivos.labores.crear',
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

describe('el DPI de los trabajadores de una labor', () => {
  it('sin jornaleros.ver no viaja en el POST, la lista ni el detalle; con él, sí', async () => {
    const capataz = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Capataz',
      apellidos: 'Sindpi',
      permisos: permisosDeLabores,
    });
    const suya = await crearLocalidadDePrueba(capataz, 'DPI-1');
    const propia = { ...escenario, cuenta: { ...escenario.cuenta, propietario: capataz }, localidadId: suya };
    const parcelaId = await crearParcelaSembrable(propia, { codigo: `DPI-${(contador += 1)}`, uso: 'cultivo_anual' });
    const ciclo = await capataz.post(RUTA_DE_CICLOS, cuerpoDeCiclo(propia, parcelaId, { codigo: `DPIC-${contador}` }));
    const cicloId = ciclo.cuerpo.id as string;

    const creada = await capataz.post(RUTA, cuerpoDeLabor(cicloId));
    const id = creada.cuerpo.id as string;
    const lista = await capataz.get(`${RUTA}?cicloId=${cicloId}`);
    const detalle = await capataz.get(`${RUTA}/${id}`);
    const completo = await propietario.get(`${RUTA}/${id}`);

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.trabajadores[0].dpi).toBeNull();
    expect(JSON.stringify(lista.cuerpo)).not.toContain(DPI);
    expect(detalle.cuerpo.trabajadores[0].dpi).toBeNull();
    expect(completo.cuerpo.trabajadores[0].dpi).toBe(DPI);
  });
});

describe('la máquina de una labor', () => {
  it('sin Activos fijos activo se rechaza con requiere_activos_fijos', async () => {
    const cicloId = await nuevoCiclo();

    const creada = await propietario.post(
      RUTA,
      cuerpoDeLabor(cicloId, { activoFijoId: randomUUID(), horasDeMaquina: '2' }),
    );

    expect(creada.estado).toBe(422);
    expect(creada.cuerpo.error.codigo).toBe('requiere_activos_fijos');
  });
});
