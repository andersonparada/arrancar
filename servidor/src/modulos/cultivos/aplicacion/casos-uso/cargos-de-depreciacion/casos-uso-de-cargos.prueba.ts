import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  CampanaNoAbiertaEnElMes,
  CargoDeDepreciacionRepetido,
  CargoInvalido,
  CargoMayorQueLaDepreciacion,
  CargoYaAnulado,
  DepreciacionNoDisponible,
} from '../../../dominio/errores-de-cargos.js';
import { BolsaSinSaldo } from '../../../dominio/errores-de-repartos.js';
import {
  CAFETAL,
  LOCALIDAD_DE_CARGOS,
  RUBRO_ELEGIDO,
  RUBRO_OTROS,
  RUBRO_PREPARACION,
  TRACTOR,
  armarCargos,
  operadorDeCargos as operador,
} from '../../../pruebas/armar-cargos.soporte.js';
import type { CargoSolicitado, SolicitudDeCargos, VistaDeCargos } from '../../dto/cargo-de-depreciacion.dto.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import {
  ConfiguracionDeAsignacionesFija,
  FechaDeInicioContableFija,
} from '../../../pruebas/dobles-de-aviso-de-inicio.soporte.js';
import { AVISO_DEPRECIACION_ANTERIOR_AL_INICIO } from '../../../dominio/reglas-de-cargos.js';
import { AnularCargoDeDepreciacion } from './anular-cargo.js';
import { RegistrarCargosDeDepreciacion } from './registrar-cargos.js';

const TODO: VistaDeCargos = { verCostos: true };

let a: ReturnType<typeof armarCargos>;

beforeEach(() => {
  a = armarCargos();
});

const pedido = (activoFijoId: string, cambios: Partial<CargoSolicitado> = {}): CargoSolicitado => ({
  activoFijoId,
  cicloId: null,
  rubroId: null,
  monto: null,
  ...cambios,
});

const solicitud = (cargos: CargoSolicitado[], cambios: Partial<SolicitudDeCargos> = {}): SolicitudDeCargos => ({
  localidadId: LOCALIDAD_DE_CARGOS,
  mes: '2026-04-01',
  cargos,
  ...cambios,
});

const registrar = (cargos: CargoSolicitado[], cambios: Partial<SolicitudDeCargos> = {}, vista = TODO) =>
  new RegistrarCargosDeDepreciacion(a.dependencias).ejecutar(operador, {
    solicitud: solicitud(cargos, cambios),
    vista,
  });

describe('RegistrarCargosDeDepreciacion', () => {
  it('carga la maquinaria a la bolsa, sin fila en el auxiliar, con el rubro de preparación de tierra', async () => {
    const [cargo] = await registrar([pedido(TRACTOR)]);

    expect(cargo).toMatchObject({
      monto: '1500.00',
      cicloId: null,
      rubroId: RUBRO_PREPARACION,
      forma: 'automatica',
      fecha: '2026-04-30',
      estado: 'vigente',
    });
    expect(a.auxiliar.filas).toEqual([]);
    expect(a.publicador.nombres()).toEqual(['cultivos.depreciacion_cargada']);
    expect(a.cargos.bloqueados).toEqual([TRACTOR]);
    expect(a.cargos.mesesBloqueados).toHaveLength(1);
  });

  it('carga la plantación a su campaña abierta, con una fila del auxiliar y el rubro Otros', async () => {
    const [cargo] = await registrar([pedido(CAFETAL)]);

    expect(cargo).toMatchObject({ monto: '800.00', cicloId: a.campana.id.valor, rubroId: RUBRO_OTROS });
    expect(a.auxiliar.filas).toEqual([
      expect.objectContaining({
        origen: 'depreciacion',
        montoCentavos: 80_000,
        esReversa: false,
        cicloId: a.campana.id.valor,
        rubroId: RUBRO_OTROS,
      }),
    ]);
  });

  it('carga varios activos juntos y deja un evento por cada uno', async () => {
    const cargos = await registrar([pedido(TRACTOR), pedido(CAFETAL)]);

    expect(cargos).toHaveLength(2);
    expect(a.publicador.nombres()).toEqual(['cultivos.depreciacion_cargada', 'cultivos.depreciacion_cargada']);
  });

  it('un activo dedicado reparte su depreciación entre la bolsa y un ciclo: lo pedido es manual', async () => {
    await registrar([pedido(TRACTOR, { monto: '600' })]);
    const [aCiclo] = await registrar([pedido(TRACTOR, { monto: '900', cicloId: a.campana.id.valor })]);

    expect(aCiclo).toMatchObject({ monto: '900.00', forma: 'manual' });
    expect(await a.cargos.cargadoVigente({ activoFijoId: TRACTOR, mes: '2026-04-01' })).toBe(150_000);
  });

  it('reparte un activo entre un ciclo y la bolsa en una sola solicitud: el renglón sin monto lleva lo que falta', async () => {
    const cargos = await registrar([pedido(TRACTOR), pedido(TRACTOR, { monto: '400', cicloId: a.campana.id.valor })]);

    const aCiclo = cargos.find((cargo) => cargo.cicloId !== null);
    const aBolsa = cargos.find((cargo) => cargo.cicloId === null);
    expect(aCiclo).toMatchObject({ monto: '400.00', forma: 'manual' });
    expect(aBolsa).toMatchObject({ monto: '1100.00', forma: 'automatica' });
  });

  it('no deja pasar de la depreciación del mes ni cargar dos veces al mismo destino', async () => {
    await registrar([pedido(TRACTOR, { monto: '600' })]);

    await expect(registrar([pedido(TRACTOR, { monto: '900.01' })])).rejects.toBeInstanceOf(CargoDeDepreciacionRepetido);
    await expect(registrar([pedido(TRACTOR, { monto: '900.01', cicloId: a.campana.id.valor })])).rejects.toBeInstanceOf(
      CargoMayorQueLaDepreciacion,
    );
  });

  it('con todo cargado, cargar otra vez es repetir', async () => {
    await registrar([pedido(TRACTOR)]);

    await expect(registrar([pedido(TRACTOR, { cicloId: a.campana.id.valor })])).rejects.toBeInstanceOf(
      CargoDeDepreciacionRepetido,
    );
  });

  it('exige que Activos fijos haya cerrado el mes', async () => {
    a.depreciacion.filas = [{ activoId: TRACTOR, localidadId: LOCALIDAD_DE_CARGOS, montoCentavos: 0, cerrada: false }];

    await expect(registrar([pedido(TRACTOR)])).rejects.toBeInstanceOf(DepreciacionNoDisponible);
  });

  it('la plantación sin campaña abierta en el mes no se carga: queda como gasto', async () => {
    a.activos.campanas = {};

    await expect(registrar([pedido(CAFETAL)])).rejects.toBeInstanceOf(CampanaNoAbiertaEnElMes);
  });

  it('la plantación solo admite su campaña', async () => {
    const otro = crypto.randomUUID();

    await expect(registrar([pedido(CAFETAL, { cicloId: otro })])).rejects.toBeInstanceOf(CargoInvalido);
  });

  it('rechaza el activo de otra localidad y el que no existe', async () => {
    a.depreciacion.filas[0]!.localidadId = crypto.randomUUID();

    await expect(registrar([pedido(TRACTOR)])).rejects.toBeInstanceOf(CargoInvalido);
    await expect(registrar([pedido(crypto.randomUUID())])).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('el rubro elegido debe existir y se respeta', async () => {
    await expect(registrar([pedido(TRACTOR, { rubroId: crypto.randomUUID() })])).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
    const [cargo] = await registrar([pedido(TRACTOR, { rubroId: RUBRO_ELEGIDO })]);

    expect(cargo!.rubroId).toBe(RUBRO_ELEGIDO);
  });

  it('exige costos, mes en primer día, al menos un activo y una localidad que se vea', async () => {
    await expect(registrar([pedido(TRACTOR)], {}, { verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(registrar([pedido(TRACTOR)], { mes: '2026-04-15' })).rejects.toBeInstanceOf(CargoInvalido);
    await expect(registrar([])).rejects.toBeInstanceOf(CargoInvalido);
    await expect(registrar([pedido(TRACTOR)], { localidadId: crypto.randomUUID() })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('si el período está cerrado, lleva la fecha del primer día abierto y avisa', async () => {
    a.fechas.primerDia = '2026-05-02';

    const [cargo] = await registrar([pedido(TRACTOR)]);

    expect(cargo).toMatchObject({ fecha: '2026-05-02' });
    expect(cargo!.avisos).toEqual([expect.objectContaining({ codigo: 'fecha_movida_a_periodo_abierto' })]);
  });
});

describe('AnularCargoDeDepreciacion', () => {
  const anular = (cargoId: string, motivo = 'Mes equivocado', vista = TODO) =>
    new AnularCargoDeDepreciacion(a.dependencias).ejecutar(operador, { cargoId, motivo, vista });

  it('anula un cargo a un ciclo: fila contraria, auditoría con el cargo como estaba y evento', async () => {
    const [cargo] = await registrar([pedido(CAFETAL)]);

    const anulado = await anular(cargo!.id);

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Mes equivocado' });
    expect(a.auxiliar.filas).toEqual([
      expect.objectContaining({ montoCentavos: 80_000, esReversa: false }),
      expect.objectContaining({ montoCentavos: -80_000, esReversa: true, origen: 'depreciacion' }),
    ]);
    expect(a.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'cultivos.cargos-por-depreciacion',
        accion: 'anular',
        anterior: expect.objectContaining({ monto: '800.00', estado: 'vigente' }),
        motivo: 'Mes equivocado',
      }),
    ]);
    expect(a.publicador.nombres()).toEqual(['cultivos.depreciacion_cargada', 'cultivos.cargo_de_depreciacion_anulado']);
  });

  it('la anulación por reapertura lleva la fecha del cargo y la manual, la de hoy', async () => {
    const [primero] = await registrar([pedido(CAFETAL)]);
    const [segundo] = await registrar([pedido(TRACTOR)]);

    await new AnularCargoDeDepreciacion(a.dependencias).anular(operador, {
      ...{ cargoId: primero!.id, motivo: 'Reapertura', porReapertura: true },
    });
    await anular(segundo!.id);

    const anulaciones = a.publicador.publicados.filter((p) => p.nombre === 'cultivos.cargo_de_depreciacion_anulado');
    expect(anulaciones.map((p) => (p.datos as { fecha: string }).fecha)).toEqual(['2026-04-30', '2026-06-10']);
  });

  it('un cargo a la bolsa ya repartido no se anula hasta anular el reparto', async () => {
    const [cargo] = await registrar([pedido(TRACTOR)]);
    a.bolsa.hayRepartos = true;

    await expect(anular(cargo!.id)).rejects.toBeInstanceOf(BolsaSinSaldo);
    expect(a.auxiliar.filas).toEqual([]);
  });

  it('no se anula dos veces, sin motivo ni sin costos, ni el que no existe', async () => {
    const [cargo] = await registrar([pedido(TRACTOR)]);

    await expect(anular(cargo!.id, ' ')).rejects.toBeInstanceOf(CargoInvalido);
    await expect(anular(cargo!.id, 'x', { verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await anular(cargo!.id);
    await expect(anular(cargo!.id)).rejects.toBeInstanceOf(CargoYaAnulado);
    await expect(anular(crypto.randomUUID())).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});

describe('aviso de una depreciación anterior al inicio de la contabilidad', () => {
  const avisosAlCargar = async (inicio: string | null, encendido = true) => {
    a.dependencias.fechaDeInicioContable = new FechaDeInicioContableFija(inicio);
    a.dependencias.configuracionDeAvisos = new ConfiguracionDeAsignacionesFija(encendido);
    const [cargo] = await registrar([pedido(TRACTOR)]);
    return cargo!.avisos;
  };

  it('con la clave encendida avisa con el texto fijo, sin bloquear', async () => {
    expect(await avisosAlCargar('2026-05-01')).toEqual([
      { codigo: 'origen_anterior_al_inicio', mensaje: AVISO_DEPRECIACION_ANTERIOR_AL_INICIO },
    ]);
    expect(AVISO_DEPRECIACION_ANTERIOR_AL_INICIO).toBe(
      'Esta depreciación es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no la cargue de nuevo',
    );
  });

  it('con la clave apagada no avisa', async () => {
    expect(await avisosAlCargar('2026-05-01', false)).toEqual([]);
  });

  it('con Contabilidad apagada o la empresa sin inicio no avisa', async () => {
    expect(await avisosAlCargar(null)).toEqual([]);
  });

  it('si el último día del mes es el del inicio o posterior no avisa', async () => {
    expect(await avisosAlCargar('2026-04-30')).toEqual([]);
  });
});
