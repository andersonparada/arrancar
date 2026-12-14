import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  NovedadDeOtroGrupo,
  NovedadFueraDelPeriodo,
  NovedadInvalida,
  NovedadYaAnulada,
  NovedadYaTomada,
  TrabajadorSinCondicionEnLaFecha,
} from '../../../dominio/errores-de-novedad.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { PlanillaNoEditable } from '../../../dominio/errores-de-planilla.js';
import { Novedad } from '../../../dominio/novedad.js';
import { Planilla } from '../../../dominio/planilla.js';
import {
  IntervinientesEnMemoria,
  NovedadesEnMemoria,
  PlanillasEnMemoria,
} from '../../../pruebas/dobles-de-planillas.js';
import type { SolicitudDeNovedad } from '../../dto/novedad.dto.js';
import { AnularNovedad } from './anular-novedad.js';
import { ListarNovedades, ListarNovedadesDeLaPlanilla } from './listar-novedades.js';
import { RegistrarNovedades } from './registrar-novedades.js';

const operador = operadorDePrueba();
const GRUPO = crypto.randomUUID();
const LOCALIDAD = crypto.randomUUID();
const TRABAJADOR = crypto.randomUUID();
const JORNAL = crypto.randomUUID();
const HORAS = crypto.randomUUID();
const BONO = crypto.randomUUID();
const conMontos = { verMontos: true };
const sinMontos = { verMontos: false };

let novedades: NovedadesEnMemoria;
let planillas: PlanillasEnMemoria;
let auditoria: AuditoriaEnMemoria;
let intervinientes: IntervinientesEnMemoria;
let planillaId: string;
let registrar: RegistrarNovedades;
let anular: AnularNovedad;
let listar: ListarNovedades;
let listarDeLaPlanilla: ListarNovedadesDeLaPlanilla;

const dias = (fecha: string, cantidad = '1'): SolicitudDeNovedad => ({
  trabajadorId: TRABAJADOR,
  fecha,
  clase: 'dias',
  conceptoId: JORNAL,
  cantidad,
});

const horas = (cantidad: string): SolicitudDeNovedad => ({
  trabajadorId: TRABAJADOR,
  fecha: '2026-03-03',
  clase: 'horas',
  conceptoId: HORAS,
  cantidad,
});

const bono = (monto: string): SolicitudDeNovedad => ({
  trabajadorId: TRABAJADOR,
  fecha: '2026-03-04',
  clase: 'monto',
  conceptoId: BONO,
  monto,
});

beforeEach(async () => {
  novedades = new NovedadesEnMemoria();
  planillas = new PlanillasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  intervinientes = new IntervinientesEnMemoria();
  novedades.condiciones.set(TRABAJADOR, {
    condicionId: crypto.randomUUID(),
    localidadId: LOCALIDAD,
    grupoDePagoId: GRUPO,
    jornada: 'diurna',
    horasSemanales: null,
  });
  novedades.conceptos.set(JORNAL, { formaDeCalculo: 'por_dia', tipo: 'ingreso', activo: true });
  novedades.conceptos.set(HORAS, { formaDeCalculo: 'por_hora', tipo: 'ingreso', activo: true });
  novedades.conceptos.set(BONO, { formaDeCalculo: 'monto_fijo', tipo: 'ingreso', activo: true });
  const planilla = Planilla.crear(Identificador.desde(operador.empresaId), {
    datos: {
      grupoDePagoId: GRUPO,
      tipo: 'ordinaria',
      complementaA: null,
      desde: '2026-03-02',
      hasta: '2026-03-08',
      fechaDePago: '2026-03-08',
      fechaDeDevengo: '2026-03-08',
      mesDeSeguridadSocial: '2026-03-01',
      localidadId: null,
    },
    numeracion: { numero: 1, anio: 2026 },
  });
  await planillas.agregar(planilla);
  planillaId = planilla.id.valor;
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    novedades,
    consultas: novedades,
    planillas,
    intervinientes,
    cifras: { parametro: async () => ({ valor: '12.0000' }) as never },
  };
  registrar = new RegistrarNovedades(dependencias);
  anular = new AnularNovedad(dependencias);
  listar = new ListarNovedades(dependencias);
  listarDeLaPlanilla = new ListarNovedadesDeLaPlanilla(dependencias);
});

describe('registrar novedades', () => {
  it('guarda el lote con la localidad y el grupo de la condición y anota al interviniente', async () => {
    const creadas = await registrar.ejecutar(operador, {
      novedades: [dias('2026-03-02'), dias('2026-03-03', '0.5')],
      planillaId,
      vista: conMontos,
    });

    expect(creadas).toHaveLength(2);
    expect(creadas[0]).toMatchObject({
      localidadId: LOCALIDAD,
      grupoDePagoId: GRUPO,
      cantidad: '1.00',
      origen: 'manual',
    });
    expect(intervinientes.anotadas).toEqual([
      expect.objectContaining({ planillaId, usuarioId: operador.usuarioId, papel: 'novedad', localidadId: LOCALIDAD }),
      expect.objectContaining({ papel: 'novedad' }),
    ]);
  });

  it('sin planilla (celular) no anota intervinientes', async () => {
    await registrar.ejecutar(operador, { novedades: [dias('2026-03-02')], planillaId: null, vista: conMontos });

    expect(intervinientes.anotadas).toEqual([]);
    expect(novedades.registros.size).toBe(1);
  });

  it('cuenta juntas las novedades del lote para los topes de la fecha', async () => {
    await expect(
      registrar.ejecutar(operador, {
        novedades: [dias('2026-03-02'), dias('2026-03-02', '0.5')],
        planillaId,
        vista: conMontos,
      }),
    ).rejects.toThrow(NovedadInvalida);
    await expect(
      registrar.ejecutar(operador, { novedades: [horas('3'), horas('1.5')], planillaId, vista: conMontos }),
    ).rejects.toThrow(NovedadInvalida);
  });

  it('cuenta lo ya registrado en la base', async () => {
    novedades.registrado.set(`${TRABAJADOR}|2026-03-02`, { dias: 100, horas: 0 });

    await expect(
      registrar.ejecutar(operador, { novedades: [dias('2026-03-02', '0.5')], planillaId, vista: conMontos }),
    ).rejects.toThrow(NovedadInvalida);
  });

  it('exige que la persona tenga condición, que la fecha esté en el período y que el grupo sea el de la planilla', async () => {
    novedades.condiciones.set('otro', {
      ...novedades.condiciones.get(TRABAJADOR)!,
      grupoDePagoId: crypto.randomUUID(),
    });
    await expect(
      registrar.ejecutar(operador, {
        novedades: [{ ...dias('2026-03-02'), trabajadorId: 'x' }],
        planillaId,
        vista: conMontos,
      }),
    ).rejects.toThrow(TrabajadorSinCondicionEnLaFecha);
    await expect(
      registrar.ejecutar(operador, { novedades: [dias('2026-03-09')], planillaId, vista: conMontos }),
    ).rejects.toThrow(NovedadFueraDelPeriodo);
    await expect(
      registrar.ejecutar(operador, {
        novedades: [{ ...dias('2026-03-02'), trabajadorId: 'otro' }],
        planillaId,
        vista: conMontos,
      }),
    ).rejects.toThrow(NovedadDeOtroGrupo);
  });

  it('exige una planilla en borrador que exista y un concepto que exista', async () => {
    const calculada = Planilla.reconstruir({
      ...planillas.registros.get(planillaId)!.instantanea(),
      estado: 'calculada',
    });
    planillas.registros.set(planillaId, calculada);

    await expect(
      registrar.ejecutar(operador, { novedades: [dias('2026-03-02')], planillaId, vista: conMontos }),
    ).rejects.toThrow(PlanillaNoEditable);
    await expect(
      registrar.ejecutar(operador, {
        novedades: [dias('2026-03-02')],
        planillaId: crypto.randomUUID(),
        vista: conMontos,
      }),
    ).rejects.toThrow(RecursoNoEncontrado);
    await expect(
      registrar.ejecutar(operador, {
        novedades: [{ ...dias('2026-03-02'), conceptoId: crypto.randomUUID() }],
        planillaId: null,
        vista: conMontos,
      }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });

  it('las de monto exigen ver montos, quedan auditadas y anotan el papel de monto', async () => {
    await expect(
      registrar.ejecutar(operador, { novedades: [bono('100')], planillaId, vista: sinMontos }),
    ).rejects.toThrow(MontosSinPermiso);
    expect(novedades.registros.size).toBe(0);

    const [creada] = await registrar.ejecutar(operador, { novedades: [bono('100')], planillaId, vista: conMontos });

    expect(creada).toMatchObject({ clase: 'monto', monto: '100.00', cantidad: null });
    expect(auditoria.acciones()).toEqual(['planilla.novedades:crear']);
    expect(intervinientes.anotadas[0]?.papel).toBe('novedad_de_monto');
  });

  it('rechaza un lote vacío', async () => {
    await expect(registrar.ejecutar(operador, { novedades: [], planillaId, vista: conMontos })).rejects.toThrow();
  });
});

describe('anular y listar novedades', () => {
  it('anula una novedad libre y la deja auditada; dos veces no', async () => {
    const [creada] = await registrar.ejecutar(operador, {
      novedades: [dias('2026-03-02')],
      planillaId: null,
      vista: conMontos,
    });

    await anular.ejecutar(operador, creada!.id);

    expect(auditoria.acciones()).toEqual(['planilla.novedades:anular']);
    expect(await listar.ejecutar(operador, { filtro: {}, vista: conMontos })).toEqual([]);
    await expect(anular.ejecutar(operador, creada!.id)).rejects.toThrow(NovedadYaAnulada);
  });

  it('no anula la que una planilla tomó', async () => {
    const [creada] = await registrar.ejecutar(operador, {
      novedades: [dias('2026-03-02')],
      planillaId: null,
      vista: conMontos,
    });
    const tomada = Novedad.reconstruir({ ...novedades.registros.get(creada!.id)!.instantanea(), planillaId });
    novedades.registros.set(creada!.id, tomada);

    await expect(anular.ejecutar(operador, creada!.id)).rejects.toThrow(NovedadYaTomada);
    await expect(anular.ejecutar(operador, crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('lista las del grupo y período de la planilla, sin montos si no los ve', async () => {
    await registrar.ejecutar(operador, { novedades: [dias('2026-03-02'), bono('75')], planillaId, vista: conMontos });
    await registrar.ejecutar(operador, { novedades: [dias('2026-03-16')], planillaId: null, vista: conMontos });

    const conVista = await listarDeLaPlanilla.ejecutar(operador, { planillaId, vista: conMontos });
    const sinVista = await listarDeLaPlanilla.ejecutar(operador, { planillaId, vista: sinMontos });

    expect(conVista).toHaveLength(2);
    expect(conVista.map((n) => n.monto)).toContain('75.00');
    expect(sinVista.map((n) => n.monto)).toEqual([null, null]);
  });
});
