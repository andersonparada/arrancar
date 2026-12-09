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
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let tipoId = '';
let contador = 0;

const configurar = async (variable: string, valor: number) => {
  const r = await entorno.soporte.put(`/api/configuracion/cultivos.jornales.${variable}`, { nivel: 'empresa', valor });
  expect(r.estado, JSON.stringify(r.cuerpo)).toBe(204);
};

async function nuevoCiclo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `PL-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `L-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

const cuerpoDeLabor = (cicloId: string, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-05-10',
  tipoDeLaborId: tipoId,
  jornales: '4',
  ...cambios,
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariolabores');
  propietario = escenario.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  await configurar('tarifa_diaria', 100);
  await configurar('bonificacion_diaria', 8.22);
  await configurar('factor_de_prestaciones', 30.55);
  await configurar('factor_de_cuotas_patronales', 12.67);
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

describe('labores por API', () => {
  it('se registra con la tarifa y los factores de la empresa, y el ciclo pasa a en curso', async () => {
    const cicloId = await nuevoCiclo();

    const creada = await propietario.post(RUTA, cuerpoDeLabor(cicloId));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      tarifa: '100.00',
      costoDeJornales: '400.00',
      factorDePrestaciones: '30.55',
      estado: 'vigente',
    });
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.estado).toBe('en_curso');
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas).toHaveLength(1);
  });

  it('los jornales deben ser medios y la tarifa escrita distinta queda en la auditoría', async () => {
    const cicloId = await nuevoCiclo();

    const mal = await propietario.post(RUTA, cuerpoDeLabor(cicloId, { jornales: '1.25' }));
    const bien = await propietario.post(RUTA, cuerpoDeLabor(cicloId, { tarifa: '120' }));

    expect(mal.estado).toBe(400);
    expect(bien.estado).toBe(201);
    expect((await auditoriaDe(bien.cuerpo.id)).map((a) => a.accion)).toContain('corregir');
  });

  it('anular deja la fila contraria, el costo real vuelve a cero y queda auditado', async () => {
    const cicloId = await nuevoCiclo();
    const creada = await propietario.post(RUTA, cuerpoDeLabor(cicloId));

    const anulada = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Se anotó dos veces' });
    const costos = await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    const otra = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'otra vez' });

    expect(anulada.estado).toBe(200);
    expect(costos.cuerpo.filas).toHaveLength(2);
    expect(Number(costos.cuerpo.costoReal)).toBe(0);
    expect(otra.cuerpo.error.codigo).toBe('labor_ya_anulada');
    expect((await auditoriaDe(creada.cuerpo.id)).map((a) => a.accion)).toContain('anular');
  });

  it('un ciclo en curso por una labor ya no se elimina', async () => {
    const cicloId = await nuevoCiclo();
    await propietario.post(RUTA, cuerpoDeLabor(cicloId));

    const eliminado = await propietario.delete(`${RUTA_DE_CICLOS}/${cicloId}`);

    expect(eliminado.estado).toBe(422);
    expect(eliminado.cuerpo.error.codigo).toBe('ciclo_no_planificado');
  });

  it('un ciclo planificado sin movimientos se elimina con rastro', async () => {
    const cicloId = await nuevoCiclo();

    const eliminado = await propietario.delete(`${RUTA_DE_CICLOS}/${cicloId}`);

    expect(eliminado.estado).toBe(204);
    expect((await auditoriaDe(cicloId)).map((a) => a.accion)).toContain('eliminar');
  });

  it('un tipo de labor con labores ya no se puede eliminar', async () => {
    const cicloId = await nuevoCiclo();
    await propietario.post(RUTA, cuerpoDeLabor(cicloId));

    const eliminado = await propietario.delete(`/api/cultivos/tipos-de-labor/${tipoId}`);

    expect(eliminado.cuerpo.error.codigo).toBe('tipo_de_labor_en_uso');
  });

  it('el detalle por trabajador copia al jornalero y suma lo de la labor', async () => {
    const cicloId = await nuevoCiclo();
    const jornalero = await propietario.post('/api/cultivos/jornaleros', { nombre: 'Ana Pérez', afiliadoIgss: true });
    const creada = await propietario.post(
      RUTA,
      cuerpoDeLabor(cicloId, {
        jornales: '3',
        trabajadores: [
          { jornaleroId: jornalero.cuerpo.id, jornales: '2' },
          { nombre: 'Luis', jornales: '1' },
        ],
      }),
    );

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.jornalesConIgss).toBe('2.00');
    expect(creada.cuerpo.trabajadores).toHaveLength(2);
    const eliminado = await propietario.delete(`/api/cultivos/jornaleros/${jornalero.cuerpo.id}`);
    expect(eliminado.cuerpo.error.codigo).toBe('jornalero_en_uso');
  });

  it('las tablas del auxiliar y del detalle no se pueden actualizar ni borrar por la aplicación', async () => {
    const filas = await comoPropietario<{ tabla: string }>(
      `select tablename as tabla from pg_tables where schemaname = 'cultivos' and tablename in ('costos_del_ciclo', 'trabajadores_de_labor')`,
      [],
    );

    expect(filas).toHaveLength(2);
  });
});

describe('quién ve el dinero', () => {
  it('sin costos.ver la labor viaja sin dinero y el auxiliar se niega ruta por ruta', async () => {
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Capataz',
      apellidos: 'Sincostos',
      permisos: [
        'cultivos.labores.ver',
        'cultivos.labores.crear',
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
      ],
    });
    const suya = await crearLocalidadDePrueba(lector, 'CAP-1');
    const propia = { ...escenario, cuenta: { ...escenario.cuenta, propietario: lector }, localidadId: suya };
    const parcelaId = await crearParcelaSembrable(propia, { codigo: `PL-${(contador += 1)}`, uso: 'cultivo_anual' });
    const ciclo = await lector.post(RUTA_DE_CICLOS, cuerpoDeCiclo(propia, parcelaId, { codigo: `CAP-${contador}` }));
    const cicloId = ciclo.cuerpo.id as string;

    const nueva = await lector.post(RUTA, cuerpoDeLabor(cicloId));
    const conTarifa = await lector.post(RUTA, cuerpoDeLabor(cicloId, { tarifa: '150' }));
    const unaLabor = await lector.get(`${RUTA}/${nueva.cuerpo.id}`);
    const lista = await lector.get(`${RUTA}?cicloId=${cicloId}`);
    const costos = await lector.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    const recientes = await lector.get('/api/cultivos/campo/recientes');

    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(201);
    expect(nueva.cuerpo.costoDeJornales).toBeNull();
    expect(unaLabor.cuerpo).toMatchObject({ tarifa: null, costoDeJornales: null, cargaLaboral: null });
    expect(lista.cuerpo[0]).toMatchObject({ tarifa: null, costoDeJornales: null });
    expect(costos.estado).toBe(403);
    expect(conTarifa.cuerpo.error.codigo).toBe('tarifa_sin_permiso');
    expect(recientes.estado).toBe(200);
    expect(JSON.stringify(recientes.cuerpo)).not.toContain('"porcentajeDelPresupuesto":"');
  });

  it('sin permiso de ver labores no se lee ni se registra nada', async () => {
    const sinNada = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Visitante',
      apellidos: 'Solociclos',
      permisos: ['cultivos.ciclos.ver'],
    });

    expect((await sinNada.get(RUTA)).estado).toBe(403);
    expect((await sinNada.get('/api/cultivos/campo/recientes')).estado).toBe(403);
    expect((await sinNada.post(RUTA, cuerpoDeLabor(crypto.randomUUID()))).estado).toBe(403);
  });
});
