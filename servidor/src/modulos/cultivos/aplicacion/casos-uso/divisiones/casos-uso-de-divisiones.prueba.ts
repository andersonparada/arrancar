import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  CicloConCosechas,
  CicloNoDivisible,
  DivisionAnteriorAlCosto,
  DivisionConMovimientos,
  DivisionInvalida,
  DivisionYaAnulada,
} from '../../../dominio/errores-de-divisiones.js';
import { CicloConAsociadosAbiertos } from '../../../dominio/errores-de-ciclos.js';
import { ParcelaConCosechas, ParcelaConLabores } from '../../../dominio/errores-de-labores.js';
import {
  PARCELA_1,
  PARCELA_2,
  armarDivisiones,
  operadorDeDivisiones as operador,
  solicitudDeDivision,
} from '../../../pruebas/armar-divisiones.soporte.js';
import type { SolicitudDeDivision, VistaDeDivisiones } from '../../dto/division.dto.js';
import { SinPermisoDeCostos, SinPermisoParaCopiarPresupuesto } from '../../errores-de-costos.js';
import { AnularDivision } from './anular-division.js';
import { DividirCiclo } from './dividir-ciclo.js';

const TODO: VistaDeDivisiones = { verCostos: true, puedeEditarCiclos: true };

let a: ReturnType<typeof armarDivisiones>;

beforeEach(() => {
  a = armarDivisiones();
});

const dividir = (cambios: Partial<SolicitudDeDivision> = {}, vista = TODO) =>
  new DividirCiclo(a.dependencias).ejecutar(operador, {
    cicloId: a.origen.id.valor,
    solicitud: solicitudDeDivision(cambios),
    vista,
  });

const anular = (divisionId: string, motivo = 'Me equivoqué') =>
  new AnularDivision(a.dependencias).ejecutar(operador, { divisionId, motivo, vista: TODO });

/** El ciclo que nació de la primera división. */
const elNuevo = async () => {
  const { cicloNuevoId } = a.divisiones.guardadas[0]!.instantanea();
  return (await a.ciclos.buscarBloqueando(Identificador.desde<'Ciclo'>(cicloNuevoId)))!;
};

const areas = (ciclo: { instantanea(): { parcelas: Array<{ areaSembradaCentesimas: number }> } }) =>
  ciclo.instantanea().parcelas.map((parcela) => parcela.areaSembradaCentesimas);

describe('DividirCiclo', () => {
  it('pasa el área y la parte proporcional del costo, rubro por rubro, al ciclo nuevo', async () => {
    const division = await dividir();

    expect(division).toMatchObject({ monto: '375.00', areaTrasladadaM2: '500.00', areaDelOrigenM2: '2000.00' });
    expect(division.renglones.map((r) => r.monto)).toEqual(['250.00', '125.00']);
    expect(a.auxiliar.filas.map((f) => [f.cicloId === a.origen.id.valor, f.montoCentavos, f.esReversa])).toEqual([
      [true, -25_000, false],
      [false, 25_000, false],
      [true, -12_500, false],
      [false, 12_500, false],
    ]);
    expect(a.auxiliar.filas.every((f) => f.origen === 'traslado_entre_ciclos')).toBe(true);
  });

  it('rebaja el área del origen y crea el nuevo en curso, ligado al origen', async () => {
    await dividir({ produccionEsperada: '40', produccionEsperadaDelOrigen: '60' });

    expect(areas(a.origen)).toEqual([50_000, 100_000]);
    expect(a.origen.instantanea().produccionEsperada).toBe('60');
    const creado = (await elNuevo()).instantanea();
    expect(creado).toMatchObject({
      estado: 'en_curso',
      divididoDeCicloId: a.origen.id.valor,
      fechaDeSiembra: '2026-05-02',
      produccionEsperada: '40',
    });
    expect(creado.parcelas.map((p) => p.areaSembradaCentesimas)).toEqual([50_000]);
    expect(a.validadas).toHaveLength(1);
  });

  it('deja en la auditoría el origen como estaba', async () => {
    await dividir();

    expect(a.auditoria.acciones()).toEqual(['cultivos.divisiones-de-ciclo:dividir']);
    expect(a.auditoria.entradas[0]?.anterior).toMatchObject({ id: a.origen.id.valor });
  });

  it('un rubro sin saldo no pasa nada y una división sin costo es válida', async () => {
    a.costos.acumulado = [];

    const division = await dividir();

    expect(division).toMatchObject({ monto: '0.00', renglones: [] });
    expect(a.auxiliar.filas).toEqual([]);
  });

  it('una parcela que pasa completa sale del origen', async () => {
    await dividir({ parcelas: [{ parcelaId: PARCELA_2, cantidad: '1000', unidad: 'm2', varasPorLadoDeCuerda: null }] });

    expect(a.origen.instantanea().parcelas.map((p) => p.parcelaId)).toEqual([PARCELA_1]);
  });

  it('sin poder editar ciclos no copia el presupuesto: se rechaza y no se divide', async () => {
    const vista = { verCostos: true, puedeEditarCiclos: false };
    await expect(dividir({ copiarPresupuesto: true }, vista)).rejects.toBeInstanceOf(SinPermisoParaCopiarPresupuesto);
    expect(a.presupuestoDelOrigen).toHaveLength(0);
    await expect(dividir({}, vista)).resolves.toBeDefined();
  });

  it('exige ver costos y no toca nada si falta', async () => {
    await expect(dividir({}, { verCostos: false, puedeEditarCiclos: true })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    expect(a.divisiones.guardadas).toEqual([]);
  });

  it('rechaza un ciclo con cosechas, una fecha anterior al último costo y un ciclo que no es anual en curso', async () => {
    a.costos.cosechas = true;
    await expect(dividir()).rejects.toBeInstanceOf(CicloConCosechas);
    a.costos.cosechas = false;
    a.costos.ultima = '2026-07-05';
    await expect(dividir()).rejects.toBeInstanceOf(DivisionAnteriorAlCosto);
    a.origen.anular({ fecha: '2026-07-06', motivo: 'x' });
    await expect(dividir({ fecha: '2026-07-08' })).rejects.toBeInstanceOf(CicloNoDivisible);
  });

  it('rechaza una fecha de división futura', async () => {
    await expect(dividir({ fecha: '2026-07-11' })).rejects.toBeInstanceOf(DivisionInvalida);
    expect(a.divisiones.guardadas).toEqual([]);
  });

  it('rechaza pasar toda el área o una parcela que no es del ciclo', async () => {
    const todo = [
      { parcelaId: PARCELA_1, cantidad: '1000', unidad: 'm2' as const, varasPorLadoDeCuerda: null },
      { parcelaId: PARCELA_2, cantidad: '1000', unidad: 'm2' as const, varasPorLadoDeCuerda: null },
    ];
    await expect(dividir({ parcelas: todo })).rejects.toBeInstanceOf(DivisionInvalida);
    const ajena = [
      { parcelaId: crypto.randomUUID(), cantidad: '1', unidad: 'm2' as const, varasPorLadoDeCuerda: null },
    ];
    await expect(dividir({ parcelas: ajena })).rejects.toBeInstanceOf(DivisionInvalida);
  });

  it('una parcela con cosechas, aunque estén anuladas, no sale del origen', async () => {
    (
      a.dependencias.referencias as unknown as {
        parcelasConCosechas: () => Promise<Array<{ codigo: string; nombre: string }>>;
      }
    ).parcelasConCosechas = async () => [{ codigo: 'PAR-2', nombre: 'El alto' }];

    await expect(
      dividir({ parcelas: [{ parcelaId: PARCELA_2, cantidad: '1000', unidad: 'm2', varasPorLadoDeCuerda: null }] }),
    ).rejects.toBeInstanceOf(ParcelaConCosechas);
  });

  it('una parcela con labores no sale del origen', async () => {
    (a.dependencias.referencias as unknown as { parcelasConLabores: () => Promise<string[]> }).parcelasConLabores =
      async () => [PARCELA_2];

    await expect(
      dividir({ parcelas: [{ parcelaId: PARCELA_2, cantidad: '1000', unidad: 'm2', varasPorLadoDeCuerda: null }] }),
    ).rejects.toBeInstanceOf(ParcelaConLabores);
  });

  it('reparte la producción esperada de cada coproducto en la proporción del área y la deja en la auditoría', async () => {
    const origenId = a.origen.id.valor;
    a.produccionesEsperadas.porCiclo.set(origenId, [{ articuloId: 'frijol', cantidad: '20.0000' }]);

    const division = await dividir();

    expect(a.produccionesEsperadas.porCiclo.get(origenId)).toEqual([{ articuloId: 'frijol', cantidad: '15.0000' }]);
    expect(a.produccionesEsperadas.porCiclo.get(division.cicloNuevoId)).toEqual([
      { articuloId: 'frijol', cantidad: '5.0000' },
    ]);
    expect(a.auditoria.entradas[0]?.anterior).toMatchObject({
      produccionesEsperadas: [expect.objectContaining({ articuloId: 'frijol', cantidad: '20.0000' })],
    });
  });

  it('sin producciones esperadas de coproductos no deja nada en el ciclo nuevo', async () => {
    const division = await dividir();

    expect(a.produccionesEsperadas.porCiclo.get(division.cicloNuevoId)).toBeUndefined();
  });

  it('el destino debe existir', async () => {
    (a.dependencias.referencias as unknown as { destinoExiste: () => Promise<boolean> }).destinoExiste = async () =>
      false;

    await expect(dividir({ destinoId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});

describe('AnularDivision', () => {
  it('devuelve el costo, el área y anula el ciclo nuevo, con la auditoría de los dos', async () => {
    const division = await dividir();
    a.auxiliar.filas.length = 0;

    const anulada = await anular(division.id);

    expect(anulada.estado).toBe('anulada');
    expect(a.auxiliar.filas.map((f) => [f.cicloId === a.origen.id.valor, f.montoCentavos, f.esReversa])).toEqual([
      [true, 25_000, true],
      [false, -25_000, true],
      [true, 12_500, true],
      [false, -12_500, true],
    ]);
    expect(areas(a.origen)).toEqual([100_000, 100_000]);
    expect((await elNuevo()).instantanea().estado).toBe('anulado');
    expect(a.auditoria.acciones()).toEqual([
      'cultivos.divisiones-de-ciclo:dividir',
      'cultivos.ciclos:anular',
      'cultivos.divisiones-de-ciclo:anular',
    ]);
  });

  describe('la producción esperada del origen', () => {
    const FRIJOL = [{ articuloId: 'frijol', cantidad: '20.0000' }];
    const anotar = () => a.produccionesEsperadas.porCiclo.set(a.origen.id.valor, [...FRIJOL]);

    it('recupera la del principal y la de los coproductos que cedió', async () => {
      anotar();
      const division = await dividir({ produccionEsperadaDelOrigen: '60' });
      expect(a.origen.instantanea().produccionEsperada).toBe('60');

      const anulada = await anular(division.id);

      expect(a.origen.instantanea().produccionEsperada).toBe('100');
      expect(a.produccionesEsperadas.porCiclo.get(a.origen.id.valor)).toEqual(FRIJOL);
      expect(anulada.avisos).toBeUndefined();
    });

    it('si la del coproducto cambió después de dividir, conserva la actual y avisa', async () => {
      anotar();
      const division = await dividir();
      a.produccionesEsperadas.porCiclo.set(a.origen.id.valor, [{ articuloId: 'frijol', cantidad: '9.0000' }]);

      const anulada = await anular(division.id);

      expect(a.produccionesEsperadas.porCiclo.get(a.origen.id.valor)).toEqual([
        { articuloId: 'frijol', cantidad: '9.0000' },
      ]);
      expect(anulada.avisos).toEqual([
        {
          codigo: 'produccion_esperada_cambio_despues_de_dividir',
          mensaje: 'La producción esperada del ciclo cambió después de la división; revísela.',
        },
      ]);
    });

    it('si la del principal cambió después de dividir, conserva la actual y avisa', async () => {
      const division = await dividir();
      a.origen.cambiarParcelas(a.origen.instantanea().parcelas, '80');

      const anulada = await anular(division.id);

      expect(a.origen.instantanea().produccionEsperada).toBe('80');
      expect(anulada.avisos).toHaveLength(1);
    });
  });

  it('no se anula si el ciclo nuevo ya tiene movimientos propios', async () => {
    const division = await dividir();
    a.costos.movimientosPropios = true;

    await expect(anular(division.id)).rejects.toBeInstanceOf(DivisionConMovimientos);
  });

  it('no se anula si el ciclo nuevo tiene ciclos asociados abiertos', async () => {
    const division = await dividir();
    a.dependencias.referencias.asociadosAbiertosDe = async () => [
      { codigo: 'FRIJOL-1', parcelas: [{ parcelaId: PARCELA_1, areaCentesimas: 100 }] },
    ];

    await expect(anular(division.id)).rejects.toBeInstanceOf(CicloConAsociadosAbiertos);
    expect((await elNuevo()).instantanea().estado).toBe('en_curso');
  });

  it('no se anula dos veces y exige motivo', async () => {
    const division = await dividir();

    await expect(anular(division.id, '  ')).rejects.toBeInstanceOf(DivisionInvalida);
    await anular(division.id);
    await expect(anular(division.id)).rejects.toBeInstanceOf(DivisionYaAnulada);
  });

  it('exige ver costos', async () => {
    const division = await dividir();

    await expect(
      new AnularDivision(a.dependencias).ejecutar(operador, {
        divisionId: division.id,
        motivo: 'x',
        vista: { verCostos: false, puedeEditarCiclos: true },
      }),
    ).rejects.toBeInstanceOf(SinPermisoDeCostos);
  });
});
