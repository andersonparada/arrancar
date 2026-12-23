import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Ciclo } from '../../../dominio/ciclo.js';
import {
  AplicacionDeCicloCerrado,
  AplicacionInvalida,
  AplicacionYaAnulada,
  FechaDeAplicacionInvalida,
  RubroDeAplicacionRequerido,
} from '../../../dominio/errores-de-aplicaciones.js';
import {
  AplicacionesEnMemoria,
  CiclosCerradosEnMemoria,
  InventarioEnMemoria,
  RecalculosEnMemoria,
  ReferenciasDeAplicacionesEnMemoria,
} from '../../../pruebas/dobles-de-aplicaciones.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion.dto.js';
import { AnularAplicacion } from './anular-aplicacion.js';
import type { DependenciasDeAplicaciones } from './dependencias-de-aplicaciones.js';
import { RegistrarAplicacion } from './registrar-aplicacion.js';

const operador = operadorDePrueba();
const RUBRO = '00000000-0000-4000-8000-0000000000b1';
const ARTICULO = '00000000-0000-4000-8000-0000000000a1';
const OTRO_ARTICULO = '00000000-0000-4000-8000-0000000000a2';
const LABOR = '00000000-0000-4000-8000-0000000000c1';
const PARCELA = crypto.randomUUID();
const TODO = { verCostos: true };
const SIN_COSTOS = { verCostos: false };

function cicloNuevo(): Ciclo {
  const parcela = { parcelaId: PARCELA, areaSembradaCentesimas: 698_737, factorDeOcupacion: '1' };
  return Ciclo.crear(Identificador.desde(operador.empresaId), {
    ...{ codigo: 'C-1', nombre: 'Maíz de primera', localidadId: crypto.randomUUID(), clase: 'anual' },
    ...{ cultivoId: crypto.randomUUID(), variedadId: null, destinoId: null, plantacionId: null },
    ...{ asociadoACicloId: null, divididoDeCicloId: null, fechaDeSiembraPlaneada: '2026-05-01' },
    ...{ fechaDeCosechaEsperada: null, produccionEsperada: null, observaciones: null },
    parcelas: [{ ...parcela, cantidadOriginal: null, unidadOriginal: null, varasPorLadoDeCuerda: null }],
  });
}

let ciclo: Ciclo;
let aplicaciones: AplicacionesEnMemoria;
let inventario: InventarioEnMemoria;
let auxiliar: AuxiliarEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let dependencias: DependenciasDeAplicaciones;

beforeEach(() => {
  ciclo = cicloNuevo();
  aplicaciones = new AplicacionesEnMemoria();
  inventario = new InventarioEnMemoria();
  auxiliar = new AuxiliarEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    repositorio: aplicaciones,
    consultas: aplicaciones,
    auxiliar,
    referencias: new ReferenciasDeAplicacionesEnMemoria({
      labores: { [LABOR]: { cicloId: ciclo.id.valor, rubroId: RUBRO, estado: 'vigente' } },
      insumos: {
        [ARTICULO]: { nombre: 'Glifosato', diasDeCarencia: 15, dosisRecomendada: '2.0000' },
        [OTRO_ARTICULO]: { nombre: 'Urea' },
      },
    }),
    inventario,
    fechaDeInicio: new FechaDeInicioFija(),
    recalculos: new RecalculosEnMemoria(),
    fechas: { primerDiaAbierto: async () => null },
  };
});

const solicitud = (cambios: Partial<SolicitudDeAplicacion> = {}): SolicitudDeAplicacion => ({
  cicloId: ciclo.id.valor,
  laborId: null,
  parcelaId: null,
  fecha: '2026-05-10',
  bodegaId: crypto.randomUUID(),
  rubroId: RUBRO,
  aplicador: null,
  responsableTecnico: null,
  areaTratadaM2: null,
  observaciones: null,
  renglones: [{ articuloId: ARTICULO, loteId: null, cantidad: '2', unidadId: null }],
  ...cambios,
});

const registrar = (cambios: Partial<SolicitudDeAplicacion> = {}, vista = TODO) =>
  new RegistrarAplicacion(dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

describe('RegistrarAplicacion', () => {
  it('pide la salida a Inventarios, carga el costo que responde, avisa la carencia y pone el ciclo en curso', async () => {
    const aplicacion = await registrar({ bodegaId: '00000000-0000-4000-8000-0000000000e1' });

    expect(inventario.salidas).toHaveLength(1);
    expect(inventario.salidas[0]).toMatchObject({
      aplicacionId: aplicacion.id,
      bodegaId: '00000000-0000-4000-8000-0000000000e1',
    });
    expect(aplicacion.costoTotal).toBe('5.00');
    expect(aplicacion.carenciaHasta).toBe('2026-05-25');
    expect(aplicacion.avisos.map((aviso) => aviso.codigo)).toEqual(['carencia']);
    expect(auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'insumos', montoCentavos: 500, esReversa: false }),
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.insumos_aplicados']);
    expect(ciclo.instantanea().estado).toBe('en_curso');
  });

  it('calcula la dosis por hectárea con el área tratada y avisa si pasa la recomendada', async () => {
    const aplicacion = await registrar({ areaTratadaM2: '5000' });

    expect(aplicacion.renglones[0]?.dosisPorHectarea).toBe('4.0000');
    expect(aplicacion.avisos.map((aviso) => aviso.codigo)).toContain('dosis_mayor_que_la_recomendada');
  });

  it('el evento lleva el tipo de inventario de cada artículo y el costo de cada insumo', async () => {
    await registrar();

    const evento = publicador.publicados[0]?.datos as { renglones: Array<Record<string, unknown>>; cicloId: string };
    expect(evento.cicloId).toBe(ciclo.id.valor);
    expect(evento.renglones[0]).toMatchObject({
      articuloId: ARTICULO,
      tipoDeInventario: 'materia_prima',
      costoCentavos: 500,
    });
  });

  it('sin costos.ver la aplicación sale sin dinero, pero con la carencia y las cantidades', async () => {
    const aplicacion = await registrar({}, SIN_COSTOS);

    expect(aplicacion.costoTotal).toBeNull();
    expect(aplicacion.renglones[0]?.costo).toBeNull();
    expect(aplicacion.carenciaHasta).toBe('2026-05-25');
    expect(aplicacion.renglones[0]?.cantidad).toBe('2.0000');
  });

  it('toma el rubro de la labor si no se escribe uno, y exige uno de los dos', async () => {
    const conLabor = await registrar({ rubroId: null, laborId: LABOR });

    expect(conLabor.rubroId).toBe(RUBRO);
    await expect(registrar({ rubroId: null })).rejects.toBeInstanceOf(RubroDeAplicacionRequerido);
  });

  it('rechaza la labor que no es del ciclo o está anulada, y la parcela ajena', async () => {
    dependencias.referencias = new ReferenciasDeAplicacionesEnMemoria({
      labores: {
        [LABOR]: { cicloId: crypto.randomUUID(), rubroId: RUBRO, estado: 'vigente' },
      },
      insumos: { [ARTICULO]: {} },
    });

    await expect(registrar({ laborId: LABOR })).rejects.toBeInstanceOf(AplicacionInvalida);
    await expect(registrar({ parcelaId: crypto.randomUUID() })).rejects.toBeInstanceOf(AplicacionInvalida);
  });

  it('un insumo que no existe o no se ve es «no encontrado» y no toca el kardex', async () => {
    const mal = registrar({
      renglones: [{ articuloId: crypto.randomUUID(), loteId: null, cantidad: '1', unidadId: null }],
    });

    await expect(mal).rejects.toBeInstanceOf(RecursoNoEncontrado);
    expect(inventario.salidas).toHaveLength(0);
  });

  it('valida las cantidades y la fecha antes de sacar nada de la bodega', async () => {
    const sinCantidad = [{ articuloId: ARTICULO, loteId: null, cantidad: '0', unidadId: null }];

    await expect(registrar({ renglones: sinCantidad })).rejects.toBeInstanceOf(AplicacionInvalida);
    await expect(registrar({ renglones: [] })).rejects.toBeInstanceOf(AplicacionInvalida);
    await expect(registrar({ fecha: '2026-06-02' })).rejects.toBeInstanceOf(FechaDeAplicacionInvalida);
    expect(inventario.salidas).toHaveLength(0);
  });

  it('si Inventarios rechaza, no queda nada del lado de Cultivos', async () => {
    inventario.falloAlSacar = new Error('existencia_negativa');

    await expect(registrar()).rejects.toThrow('existencia_negativa');
    expect(auxiliar.filas).toHaveLength(0);
    expect(publicador.publicados).toHaveLength(0);
    expect(await aplicaciones.listar()).toHaveLength(0);
  });

  it('no registra en un ciclo cerrado', async () => {
    const cerrado = { ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) };

    await expect(
      new RegistrarAplicacion(cerrado).ejecutar(operador, { solicitud: solicitud(), vista: TODO }),
    ).rejects.toBeInstanceOf(AplicacionDeCicloCerrado);
    expect(inventario.salidas).toHaveLength(0);
  });
});

describe('AnularAplicacion', () => {
  const avisoDeAnulacion = () =>
    publicador.publicados.at(-1)?.datos as { renglones: Array<{ costoCentavos: number; variacionCentavos: number }> };

  const anular = (aplicacionId: string, motivo = 'Se anotó dos veces') =>
    new AnularAplicacion(dependencias).ejecutar(operador, { aplicacionId, motivo, vista: TODO });

  it('anula la salida en Inventarios, agrega la fila contraria, publica y deja el rastro con los costos', async () => {
    const aplicacion = await registrar();

    const anulada = await anular(aplicacion.id);

    expect(anulada.estado).toBe('anulada');
    expect(inventario.anuladas).toEqual([aplicacion.id]);
    expect(auxiliar.filas).toHaveLength(2);
    expect(auxiliar.filas[1]).toMatchObject({ origen: 'insumos', montoCentavos: -500, esReversa: true });
    expect(publicador.nombres()).toEqual(['cultivos.insumos_aplicados', 'cultivos.aplicacion_anulada']);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'cultivos.aplicaciones', accion: 'anular', registroId: aplicacion.id }),
    ]);
    expect((auditoria.entradas[0]?.anterior as { costoTotal: string }).costoTotal).toBe('5.00');
  });

  it('lo llevado a variación no se revierte del auxiliar, que nunca lo recibió', async () => {
    const aplicacion = await registrar();
    aplicaciones.variaciones = 120;

    await anular(aplicacion.id);

    expect(auxiliar.filas[1]?.montoCentavos).toBe(-380);
    expect(avisoDeAnulacion().renglones[0]?.costoCentavos).toBe(380);
    expect(avisoDeAnulacion().renglones[0]?.variacionCentavos).toBe(120);
  });

  it('con un recálculo ya repartido a otro ciclo se rechaza antes de tocar Inventarios', async () => {
    const aplicacion = await registrar();
    aplicaciones.recalculoRepartido = true;

    await expect(anular(aplicacion.id)).rejects.toMatchObject({ codigo: 'aplicacion_con_recalculo_repartido' });

    expect(inventario.anuladas).toHaveLength(0);
    expect(auxiliar.filas).toHaveLength(1);
  });

  it('no anula dos veces ni una aplicación que no existe', async () => {
    const aplicacion = await registrar();
    await anular(aplicacion.id);

    await expect(anular(aplicacion.id)).rejects.toBeInstanceOf(AplicacionYaAnulada);
    await expect(anular(crypto.randomUUID())).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('exige el motivo', async () => {
    const aplicacion = await registrar();

    await expect(anular(aplicacion.id, '  ')).rejects.toBeInstanceOf(AplicacionInvalida);
    expect(inventario.anuladas).toHaveLength(0);
  });

  it('no anula en un ciclo cerrado', async () => {
    const aplicacion = await registrar();
    const cerrado = new CiclosCerradosEnMemoria(ciclo);

    await expect(
      new AnularAplicacion({ ...dependencias, ciclos: cerrado }).ejecutar(operador, {
        aplicacionId: aplicacion.id,
        motivo: 'x',
        vista: TODO,
      }),
    ).rejects.toBeInstanceOf(AplicacionDeCicloCerrado);
  });
});
