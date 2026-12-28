import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import {
  GrupoDePagoInactivo,
  PeriodoFueraDelGrupo,
  PlanillaNoEditable,
  PlanillaYaExiste,
} from '../../../dominio/errores-de-planilla.js';
import { PlanillasEnMemoria } from '../../../pruebas/dobles-de-planillas.js';
import { GruposDePagoEnMemoria } from '../../../pruebas/dobles-de-grupos-de-pago.js';
import { CrearPlanilla } from './crear-planilla.js';
import { DescartarPlanilla } from './descartar-planilla.js';
import { ListarPlanillas, ObtenerPlanilla } from './listar-y-obtener-planillas.js';
import { SugerirPlanilla } from './sugerir-planilla.js';

const operador = operadorDePrueba();
const conMontos = { verMontos: true };
const sinMontos = { verMontos: false };

let grupos: GruposDePagoEnMemoria;
let planillas: PlanillasEnMemoria;
let auditoria: AuditoriaEnMemoria;
let grupoId: string;
let inicioDeLaEmpresa: string | null;

async function nuevoGrupo(cambios: { periodicidad?: 'semanal' | 'quincenal'; activo?: boolean } = {}) {
  const grupo = GrupoDePago.crear(Identificador.desde(operador.empresaId), {
    codigo: 'G-1',
    nombre: 'Grupo',
    periodicidad: cambios.periodicidad ?? 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: cambios.activo ?? true,
  });
  await grupos.agregar(grupo);
  return grupo.id.valor;
}

function casos() {
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: new RelojFijo('2026-03-04'),
    correlativos: new CorrelativosEnMemoria(true),
    planillas,
    consultas: planillas,
    grupos,
    cargaInicial: { obtener: async () => ({ fechaDeInicio: inicioDeLaEmpresa, cerrada: false }) },
  };
  return {
    listar: new ListarPlanillas(dependencias),
    obtener: new ObtenerPlanilla({
      ...dependencias,
      descuentos: {} as never,
      retenciones: {} as never,
      costoEnCultivos: {} as never,
    }),
    sugerir: new SugerirPlanilla(dependencias),
    crear: new CrearPlanilla(dependencias),
    descartar: new DescartarPlanilla({ ...dependencias, aprobacion: { veTodosLosRecibos: async () => true } as never }),
  };
}

let usos: ReturnType<typeof casos>;

beforeEach(async () => {
  grupos = new GruposDePagoEnMemoria();
  planillas = new PlanillasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  inicioDeLaEmpresa = null;
  usos = casos();
  grupoId = await nuevoGrupo();
});

describe('crear planillas', () => {
  it('crea una ordinaria en borrador con las fechas por omisión y el siguiente número', async () => {
    const primera = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );
    const segunda = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-09', hasta: '2026-03-15' },
      conMontos,
    );

    expect(primera).toMatchObject({
      numero: 1,
      anio: 2026,
      estado: 'borrador',
      tipo: 'ordinaria',
      fechaDePago: '2026-03-08',
      fechaDeDevengo: '2026-03-08',
      mesDeSeguridadSocial: '2026-03-01',
      totalNeto: '0.00',
    });
    expect(segunda.numero).toBe(2);
  });

  it('respeta una fecha de pago y un mes de IGSS indicados', async () => {
    const creada = await usos.crear.ejecutar(
      operador,
      {
        grupoDePagoId: grupoId,
        desde: '2026-03-30',
        hasta: '2026-04-05',
        fechaDePago: '2026-04-07',
        mesDeSeguridadSocial: '2026-03-01',
      },
      conMontos,
    );

    expect(creada).toMatchObject({
      fechaDePago: '2026-04-07',
      mesDeSeguridadSocial: '2026-03-01',
      fechaDeDevengo: '2026-04-05',
    });
  });

  it('rechaza un período que no es completo, uno repetido y un grupo inactivo o ajeno', async () => {
    await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );

    await expect(
      usos.crear.ejecutar(operador, { grupoDePagoId: grupoId, desde: '2026-03-03', hasta: '2026-03-09' }, conMontos),
    ).rejects.toThrow(PeriodoFueraDelGrupo);
    await expect(
      usos.crear.ejecutar(operador, { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' }, conMontos),
    ).rejects.toThrow(PlanillaYaExiste);
    await expect(
      usos.crear.ejecutar(
        operador,
        { grupoDePagoId: await nuevoGrupo({ activo: false }), desde: '2026-03-02', hasta: '2026-03-08' },
        conMontos,
      ),
    ).rejects.toThrow(GrupoDePagoInactivo);
    await expect(
      usos.crear.ejecutar(
        operador,
        { grupoDePagoId: crypto.randomUUID(), desde: '2026-03-02', hasta: '2026-03-08' },
        conMontos,
      ),
    ).rejects.toThrow(RecursoNoEncontrado);
  });

  it('sin permiso de ver montos devuelve los totales en blanco', async () => {
    const creada = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      sinMontos,
    );

    expect(creada).toMatchObject({ totalDevengado: null, totalNeto: null, totalAportes: null });
  });
});

describe('la primera planilla desde el inicio de la empresa', () => {
  it('admite el período recortado al día de inicio y lo propone; no otro recorte', async () => {
    inicioDeLaEmpresa = '2026-03-04';
    const sugerida = await usos.sugerir.ejecutar(operador, grupoId);
    expect(sugerida).toMatchObject({ desde: '2026-03-04', hasta: '2026-03-08', inicioDeLaEmpresa: '2026-03-04' });

    await expect(
      usos.crear.ejecutar(operador, { grupoDePagoId: grupoId, desde: '2026-03-05', hasta: '2026-03-08' }, conMontos),
    ).rejects.toThrow(PeriodoFueraDelGrupo);
    const primera = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-04', hasta: '2026-03-08' },
      conMontos,
    );
    expect(primera.desde).toBe('2026-03-04');
  });
});

describe('sugerir y consultar planillas', () => {
  it('sugiere el período de hoy si el grupo no tiene planillas y el siguiente si las tiene', async () => {
    const primera = await usos.sugerir.ejecutar(operador, grupoId);
    await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );
    const siguiente = await usos.sugerir.ejecutar(operador, grupoId);

    expect(primera).toMatchObject({ desde: '2026-03-02', hasta: '2026-03-08', fechaDePago: '2026-03-08' });
    expect(siguiente).toMatchObject({ desde: '2026-03-09', hasta: '2026-03-15', mesDeSeguridadSocial: '2026-03-01' });
  });

  it('en la primera planilla propone el período del día anotado más antiguo desde el inicio', async () => {
    inicioDeLaEmpresa = '2026-02-02';
    planillas.diasAnotados.push(
      { grupoDePagoId: grupoId, fecha: '2026-02-24' },
      { grupoDePagoId: grupoId, fecha: '2026-02-11' },
      { grupoDePagoId: grupoId, fecha: '2026-01-20' },
    );

    const sugerida = await usos.sugerir.ejecutar(operador, grupoId);

    expect(sugerida).toMatchObject({
      desde: '2026-02-09',
      hasta: '2026-02-15',
      primeraDelGrupo: true,
      primerDiaAnotado: '2026-02-11',
    });
  });

  it('con planillas ya hechas sigue a la última aunque queden días viejos', async () => {
    planillas.diasAnotados.push({ grupoDePagoId: grupoId, fecha: '2026-02-11' });
    await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );

    const siguiente = await usos.sugerir.ejecutar(operador, grupoId);

    expect(siguiente).toMatchObject({ desde: '2026-03-09', primeraDelGrupo: false, primerDiaAnotado: null });
  });

  it('lista por filtros y abre por id', async () => {
    const creada = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );

    expect(await usos.listar.ejecutar(operador, { filtro: { estado: 'borrador' }, vista: conMontos })).toHaveLength(1);
    expect(await usos.listar.ejecutar(operador, { filtro: { estado: 'aprobada' }, vista: conMontos })).toEqual([]);
    expect(await usos.obtener.ejecutar(operador, { planillaId: creada.id, vista: conMontos })).toEqual(creada);
    await expect(
      usos.obtener.ejecutar(operador, { planillaId: crypto.randomUUID(), vista: conMontos }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('descartar planillas', () => {
  it('borra el borrador y deja su rastro con cómo estaba', async () => {
    const creada = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );

    await usos.descartar.ejecutar(operador, creada.id);

    expect(planillas.registros.size).toBe(0);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'planilla.planillas',
        accion: 'eliminar',
        registroId: creada.id,
        anterior: creada,
      }),
    ]);
  });

  it('no descarta una planilla aprobada ni una que no existe', async () => {
    const creada = await usos.crear.ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      conMontos,
    );
    const instantanea = planillas.registros.get(creada.id)!.instantanea();
    const { Planilla } = await import('../../../dominio/planilla.js');
    planillas.registros.set(creada.id, Planilla.reconstruir({ ...instantanea, estado: 'aprobada' }));

    await expect(usos.descartar.ejecutar(operador, creada.id)).rejects.toThrow(PlanillaNoEditable);
    await expect(usos.descartar.ejecutar(operador, crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
    expect(auditoria.entradas).toEqual([]);
  });
});
