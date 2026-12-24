import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Ciclo } from '../../../dominio/ciclo.js';
import {
  CicloConCiclosLigados,
  CicloConMovimientos,
  CicloNoPlanificado,
  FechaDeLaborInvalida,
  LaborDeCicloCerrado,
  LaborYaAnulada,
  TarifaNoConfigurada,
  TarifaSinPermiso,
} from '../../../dominio/errores-de-labores.js';
import {
  AuxiliarEnMemoria,
  CiclosEnMemoria,
  ConfiguracionDeJornalesFija,
  FechaDeInicioFija,
  LaboresEnMemoria,
  ReferenciasDeLaboresEnMemoria,
  SOLICITUD_DE_LABOR,
} from '../../../pruebas/dobles-de-labores.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { SolicitudDeLabor, VistaDeCostos } from '../../dto/labor.dto.js';
import { AnularLabor } from './anular-labor.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';
import { ObtenerCostosDelCiclo } from './obtener-costos-del-ciclo.js';
import { RegistrarLabor } from './registrar-labor.js';

const operador = operadorDePrueba();
const TIPO = '00000000-0000-4000-8000-0000000000a1';
const RUBRO = '00000000-0000-4000-8000-0000000000b1';
const JORNALERO = '00000000-0000-4000-8000-0000000000c1';
const TODO: VistaDeCostos = { verCostos: true, puedeCambiarTarifa: true, verDpi: true };
const SIN_COSTOS: VistaDeCostos = { verCostos: false, puedeCambiarTarifa: false, verDpi: false };

function cicloNuevo(): Ciclo {
  return Ciclo.crear(Identificador.desde(operador.empresaId), {
    codigo: 'C-1',
    nombre: 'Maíz de primera',
    localidadId: crypto.randomUUID(),
    clase: 'anual',
    cultivoId: crypto.randomUUID(),
    variedadId: null,
    destinoId: null,
    plantacionId: null,
    asociadoACicloId: null,
    divididoDeCicloId: null,
    fechaDeSiembraPlaneada: '2026-05-01',
    fechaDeCosechaEsperada: null,
    produccionEsperada: null,
    observaciones: null,
    parcelas: [
      {
        parcelaId: crypto.randomUUID(),
        areaSembradaCentesimas: 10000,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}

let ciclo: Ciclo;
let ciclos: CiclosEnMemoria;
let labores: LaboresEnMemoria;
let auxiliar: AuxiliarEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let dependencias: DependenciasDeLabores;

beforeEach(() => {
  ciclo = cicloNuevo();
  ciclos = new CiclosEnMemoria([ciclo]);
  labores = new LaboresEnMemoria();
  auxiliar = new AuxiliarEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos,
    repositorio: labores,
    consultas: labores,
    auxiliar,
    referencias: new ReferenciasDeLaboresEnMemoria({
      tipos: { [TIPO]: { rubroId: RUBRO, activo: true } },
      jornaleros: { [JORNALERO]: { nombre: 'Ana', dpi: null, afiliadoIgss: true, activo: true } },
    }),
    configuracion: new ConfiguracionDeJornalesFija(),
    fechaDeInicio: new FechaDeInicioFija(),
    jornales: { rigeDesde: async () => null },
  };
});
const solicitud = (cambios: Partial<SolicitudDeLabor> = {}): SolicitudDeLabor => ({
  ...SOLICITUD_DE_LABOR,
  cicloId: ciclo.id.valor,
  tipoDeLaborId: TIPO,
  ...cambios,
});

const registrar = (cambios: Partial<SolicitudDeLabor> = {}, vista: VistaDeCostos = TODO) =>
  new RegistrarLabor(dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

describe('RegistrarLabor', () => {
  it('no admite jornales desde la fecha en que se anotan en el día de la cuadrilla', async () => {
    dependencias = { ...dependencias, jornales: { rigeDesde: async () => '2026-05-10' } };

    await expect(registrar({ fecha: '2026-05-10' })).rejects.toMatchObject({ codigo: 'jornales_se_anotan_en_el_dia' });
    await expect(registrar({ fecha: '2026-05-09' })).resolves.toBeDefined();
  });

  it('rechaza la labor anterior a la fecha de inicio de la empresa y no limita si aún no la tiene', async () => {
    dependencias = { ...dependencias, fechaDeInicio: new FechaDeInicioFija('2026-05-10') };
    await expect(registrar({ fecha: '2026-05-09' })).rejects.toBeInstanceOf(FechaDeLaborInvalida);
    await expect(registrar({ fecha: '2026-05-10' })).resolves.toBeDefined();
    dependencias = { ...dependencias, fechaDeInicio: new FechaDeInicioFija(null) };
    await expect(registrar({ fecha: '2026-05-09' })).resolves.toBeDefined();
  });

  it('toma la tarifa de la empresa, carga el auxiliar, publica el devengo y pone el ciclo en curso', async () => {
    const labor = await registrar();

    expect(labor.tarifa).toBe('100.00');
    expect(labor.costoDeJornales).toBe('500.00');
    expect(labor.rubroId).toBe(RUBRO);
    expect(auxiliar.filas).toHaveLength(1);
    expect(auxiliar.filas[0]).toMatchObject({ origen: 'jornales', esReversa: false });
    expect(auxiliar.filas[0]?.montoCentavos).toBeGreaterThan(50000);
    expect(publicador.nombres()).toEqual(['cultivos.jornales_devengados']);
    expect(ciclo.instantanea().estado).toBe('en_curso');
    expect(auditoria.entradas).toEqual([]);
  });

  it('el detalle con un jornalero afiliado cuenta sus jornales en el IGSS', async () => {
    const labor = await registrar({
      jornales: '2',
      trabajadores: [{ jornaleroId: JORNALERO, nombre: null, dpi: null, jornales: '2', afiliadoIgss: null }],
    });
    expect(labor.jornalesConIgss).toBe('2.00');
  });

  it('sin permiso para cambiar la tarifa, una tarifa escrita se rechaza y no se ignora', async () => {
    await expect(registrar({ tarifa: '150' }, SIN_COSTOS)).rejects.toBeInstanceOf(TarifaSinPermiso);
    await expect(
      registrar({ tarifa: '150' }, { verCostos: true, puedeCambiarTarifa: false, verDpi: true }),
    ).rejects.toBeInstanceOf(TarifaSinPermiso);
    expect(auxiliar.filas).toEqual([]);
  });

  it('una tarifa distinta de la de la empresa deja lo propuesto y lo confirmado en la auditoría', async () => {
    await registrar({ tarifa: '150' });

    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cultivos.labores',
      accion: 'corregir',
      anterior: { tarifaPropuesta: '100.00', tarifaConfirmada: '150.00' },
    });
  });

  it('una tarifa igual a la de la empresa no audita', async () => {
    await registrar({ tarifa: '100' });

    expect(auditoria.entradas).toEqual([]);
  });

  it('sin tarifa configurada ni escrita pide una', async () => {
    dependencias.configuracion = new ConfiguracionDeJornalesFija({ tarifaCentavos: null });

    await expect(registrar()).rejects.toBeInstanceOf(TarifaNoConfigurada);
  });

  it('quien no ve costos registra pero no recibe dinero', async () => {
    const labor = await registrar({}, SIN_COSTOS);

    expect([labor.tarifa, labor.costoDeJornales, labor.cargaLaboral, labor.prestaciones]).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(labor.jornales).toBe('5.00');
    expect(auxiliar.filas).toHaveLength(1);
  });

  it('un ciclo cerrado no admite labores', async () => {
    ciclo.anular({ fecha: '2026-05-20', motivo: 'se cancela' });

    await expect(registrar()).rejects.toBeInstanceOf(LaborDeCicloCerrado);
  });

  it('un ciclo que no existe es «no encontrado»', async () => {
    await expect(registrar({ cicloId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('una labor sin jornales no carga el auxiliar ni publica', async () => {
    const labor = await registrar({ jornales: '0' });

    expect(labor.costoDeJornales).toBe('0.00');
    expect(auxiliar.filas).toEqual([]);
    expect(publicador.publicados).toEqual([]);
  });
});

describe('AnularLabor', () => {
  it('agrega la fila contraria, publica la anulación y audita con los montos aunque no vea costos', async () => {
    const registrada = await registrar();

    const anulada = await new AnularLabor(dependencias).ejecutar(operador, {
      laborId: registrada.id,
      motivo: 'Se anotó dos veces',
      vista: SIN_COSTOS,
    });

    expect(anulada.estado).toBe('anulada');
    expect(anulada.costoDeJornales).toBeNull();
    expect(auxiliar.filas).toHaveLength(2);
    expect(auxiliar.filas[1]).toMatchObject({ esReversa: true });
    expect((auxiliar.filas[0]?.montoCentavos ?? 0) + (auxiliar.filas[1]?.montoCentavos ?? 0)).toBe(0);
    expect(publicador.nombres()).toEqual(['cultivos.jornales_devengados', 'cultivos.jornales_anulados']);
    expect(publicador.publicados.at(-1)?.datos).toMatchObject({ anteriorAlInicio: false });
    expect(auditoria.entradas[0]).toMatchObject({ accion: 'anular', motivo: 'Se anotó dos veces' });
    expect((auditoria.entradas[0]?.anterior as { costoDeJornales: string }).costoDeJornales).toBe('500.00');
  });

  it('no se anula dos veces', async () => {
    const registrada = await registrar();
    const anular = () =>
      new AnularLabor(dependencias).ejecutar(operador, { laborId: registrada.id, motivo: 'error', vista: TODO });
    await anular();

    await expect(anular()).rejects.toBeInstanceOf(LaborYaAnulada);
  });

  it('una labor que no existe es «no encontrada»', async () => {
    await expect(
      new AnularLabor(dependencias).ejecutar(operador, { laborId: crypto.randomUUID(), motivo: 'x', vista: TODO }),
    ).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});

const casoDeCostos = () =>
  new ObtenerCostosDelCiclo(dependencias, { deCiclo: async () => [] }, { obtener: async () => null });

describe('ObtenerCostosDelCiclo', () => {
  it('el auxiliar es dinero: sin costos.ver se niega aunque se llame sin pasar por la ruta', async () => {
    const caso = casoDeCostos();

    await expect(caso.ejecutar(operador, { cicloId: ciclo.id.valor, vista: SIN_COSTOS })).rejects.toBeInstanceOf(
      SinPermisoDeCostos,
    );
  });

  it('con costos.ver devuelve el costo real', async () => {
    await registrar();

    const costos = await casoDeCostos().ejecutar(operador, {
      cicloId: ciclo.id.valor,
      vista: TODO,
    });

    expect(Number(costos.costoReal)).toBeGreaterThan(500);
  });
});

describe('errores de eliminar un ciclo', () => {
  it('cada respuesta de la base es un error de negocio', () => {
    expect([
      new CicloNoPlanificado().codigo,
      new CicloConMovimientos('eliminar').codigo,
      new CicloConCiclosLigados().codigo,
    ]).toEqual(['ciclo_no_planificado', 'ciclo_con_movimientos', 'ciclo_con_ciclos_ligados']);
  });
});
