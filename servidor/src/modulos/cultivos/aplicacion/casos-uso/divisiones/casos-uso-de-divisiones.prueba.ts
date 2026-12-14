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
import { ParcelaConLabores } from '../../../dominio/errores-de-labores.js';
import {
  PARCELA_1,
  RUBRO_A,
  PARCELA_2,
  armarDivisiones,
  operadorDeDivisiones as operador,
  solicitudDeDivision,
} from '../../../pruebas/armar-divisiones.soporte.js';
import type { SolicitudDeDivision, VistaDeDivisiones } from '../../dto/division.dto.js';
import { SinPermisoDeCostos, SinPermisoParaCopiarPresupuesto } from '../../errores-de-costos.js';
import { AnularDivision } from './anular-division.js';
import { RenglonDePresupuesto } from '../../../dominio/renglon-de-presupuesto.js';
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

  it('con la bandera, copia al ciclo nuevo la parte proporcional del presupuesto de los meses que faltan', async () => {
    const contexto = {
      empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
      cicloId: a.origen.id.valor,
      localidadId: 'l',
    };
    const renglon = (mes: string) =>
      RenglonDePresupuesto.crear(contexto, {
        rubroId: RUBRO_A,
        tipoDeLaborId: null,
        articuloId: null,
        concepto: 'Abono',
        mes,
        cantidad: null,
        unidad: null,
        costoUnitario: null,
        monto: '100.00',
      });
    a.presupuestoDelOrigen.push(renglon('2026-05-01'), renglon('2026-07-01'), renglon('2026-09-01'));

    await dividir({ copiarPresupuesto: true });

    const nuevoId = (await elNuevo()).id.valor;
    expect(
      a.presupuestoAgregado.map((r) => [r.instantanea().cicloId, r.instantanea().mes, r.instantanea().montoCentavos]),
    ).toEqual([
      [nuevoId, '2026-07-01', 2500],
      [nuevoId, '2026-09-01', 2500],
    ]);
  });

  it('sin poder editar ciclos no copia el presupuesto: se rechaza y no se divide', async () => {
    const vista = { verCostos: true, puedeEditarCiclos: false };
    await expect(dividir({ copiarPresupuesto: true }, vista)).rejects.toBeInstanceOf(SinPermisoParaCopiarPresupuesto);
    expect(a.presupuestoAgregado).toHaveLength(0);
    await expect(dividir({}, vista)).resolves.toBeDefined();
  });

  it('sin la bandera no copia presupuesto', async () => {
    await dividir();
    expect(a.presupuestoAgregado).toEqual([]);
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

  it('una parcela con labores no sale del origen', async () => {
    (a.dependencias.referencias as unknown as { parcelasConLabores: () => Promise<string[]> }).parcelasConLabores =
      async () => [PARCELA_2];

    await expect(
      dividir({ parcelas: [{ parcelaId: PARCELA_2, cantidad: '1000', unidad: 'm2', varasPorLadoDeCuerda: null }] }),
    ).rejects.toBeInstanceOf(ParcelaConLabores);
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
