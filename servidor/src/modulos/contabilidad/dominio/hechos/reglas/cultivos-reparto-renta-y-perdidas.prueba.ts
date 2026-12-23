import { describe, expect, it } from 'vitest';
import {
  ReglaDeAjusteDeDivisionAVariacion,
  ReglaDeAjusteDeDivisionDesdeVariacion,
} from './cultivos-ajustes-de-division.js';
import { ReglaDePerdidaAnulada, ReglaDePerdidaReclasificada, ReglaDePerdidaRegistrada } from './cultivos-perdidas.js';
import { ReglaDeRentaEnEspecieDevengada } from './cultivos-renta-en-especie.js';
import { ReglaDeRepartoAnulado, ReglaDeRepartoRegistrado } from './cultivos-repartos.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const base = { empresaId: 'e', localidadId: 'loc-1', fecha: '2026-05-31' };

describe('reparto de la bolsa (§9.3)', () => {
  const reparto = {
    ...base,
    repartoId: 'rep-1',
    mes: '2026-05-01',
    deCierre: false,
    noAbsorbidoCentavos: 10_000,
    lineas: [
      { cicloId: 'c1', cultivoId: 'maiz', claseDeCiclo: 'anual', montoCentavos: 60_000 },
      { cicloId: 'c2', cultivoId: 'maiz', claseDeCiclo: 'anual', montoCentavos: 20_000 },
      { cicloId: 'c3', cultivoId: 'cafe', claseDeCiclo: 'formacion', montoCentavos: 30_000 },
    ],
  };

  it('pasa la bolsa a cada cultivo y lo no absorbido a gasto, y cuadra', () => {
    const plan = new ReglaDeRepartoRegistrado().planear(evento('cultivos.reparto_registrado', reparto));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', debe: 80_000 },
      { rol: 'plantaciones_en_formacion', llave: 'cafe', debe: 30_000 },
      { rol: 'costos_agricolas_no_absorbidos', llave: 'loc-1', debe: 10_000 },
      { rol: 'costos_agricolas_por_distribuir', llave: 'loc-1', haber: 120_000 },
    ]);
  });

  it('el reparto de cierre manda todo a no absorbidos, y anularlo reversa su partida', () => {
    const decierre = { ...reparto, deCierre: true, lineas: [], noAbsorbidoCentavos: 50_000 };
    const plan = new ReglaDeRepartoRegistrado().planear(evento('cultivos.reparto_registrado', decierre));
    const anulado = new ReglaDeRepartoAnulado().planear(evento('cultivos.reparto_anulado', reparto));

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'costos_agricolas_no_absorbidos', debe: 50_000 },
      { rol: 'costos_agricolas_por_distribuir', haber: 50_000 },
    ]);
    expect(anulado).toMatchObject({ tipo: 'cancelacion', cancelacion: { origen: { modulo: 'cultivos.repartos' } } });
  });
});

describe('renta en especie (§9.3)', () => {
  it('devenga contra renta en especie por pagar con el arrendador como tercero', () => {
    const plan = new ReglaDeRentaEnEspecieDevengada().planear(
      evento('cultivos.renta_en_especie_devengada', {
        ...base,
        cicloId: 'c1',
        cultivoId: 'maiz',
        claseDeCiclo: 'anual',
        asignacionId: 'a-1',
        contratoId: 'k-1',
        articuloId: 'art',
        mes: '2026-05-01',
        cantidad: '10',
        aBolsa: false,
        arrendadorTerceroId: 'ter-arrendador',
        montoCentavos: 250_000,
      }),
    );

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', debe: 250_000 },
      { rol: 'renta_en_especie_por_pagar', terceroId: 'ter-arrendador', haber: 250_000 },
    ]);
  });

  it('sin arrendador el devengo queda con error y no se asienta', () => {
    const devengar = () =>
      new ReglaDeRentaEnEspecieDevengada().planear(
        evento('cultivos.renta_en_especie_devengada', {
          ...{ ...base, cicloId: 'c1', cultivoId: 'maiz', claseDeCiclo: 'anual', asignacionId: 'a-1' },
          ...{ mes: '2026-05-01', aBolsa: false, arrendadorTerceroId: null, montoCentavos: 250_000 },
        }),
      );

    expect(devengar).toThrow(expect.objectContaining({ codigo: 'renta_sin_arrendador' }) as Error);
  });
});

describe('pérdidas agrícolas (§9.3)', () => {
  const perdida = {
    ...base,
    cicloId: 'c1',
    cultivoId: 'maiz',
    claseDeCiclo: 'anual',
    perdidaId: 'p-1',
    causa: 'exceso_de_lluvia',
    soporte: 'acta_notarial',
    conActa: true,
    montoCentavos: 90_000,
  };
  const registrar = (cambios: object = {}) =>
    new ReglaDePerdidaRegistrada().planear(evento('cultivos.perdida_registrada', { ...perdida, ...cambios }));

  it('con acta o sin acta lleva su llave, y los dos salen a gasto desde en proceso', () => {
    expect(lineasDe(registrar())).toMatchObject([
      { rol: 'perdidas_agricolas', llave: 'con_acta', debe: 90_000 },
      { rol: 'cultivos_en_proceso', llave: 'maiz', haber: 90_000 },
    ]);
    expect(lineasDe(registrar({ soporte: 'ninguno', conActa: false }))[0]).toMatchObject({ llave: 'sin_acta' });
  });

  it('una pérdida de formación sale de plantaciones en formación, y anularla reversa su partida', () => {
    expect(lineasDe(registrar({ claseDeCiclo: 'formacion' }))[1]).toMatchObject({ rol: 'plantaciones_en_formacion' });
    const anulada = new ReglaDePerdidaAnulada().planear(evento('cultivos.perdida_anulada', perdida));

    expect(anulada).toMatchObject({ tipo: 'cancelacion', cancelacion: { origen: { modulo: 'cultivos.perdidas' } } });
  });
});

describe('pérdida a la que se le adjunta el acta después', () => {
  const planear = (montoCentavos: number, fechaDeLaPerdida: string = base.fecha, fecha: string = base.fecha) =>
    new ReglaDePerdidaReclasificada().planear(
      evento('cultivos.perdida_reclasificada', {
        ...{ ...base, perdidaId: 'p-1', conActa: true, montoCentavos, fecha, fechaDeLaPerdida },
      }),
    );

  it('mueve el gasto de la llave sin acta a la de con acta, solo si la pérdida tiene partida', () => {
    const plan = planear(90_000);

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'perdidas_agricolas', llave: 'con_acta', debe: 90_000 },
      { rol: 'perdidas_agricolas', llave: 'sin_acta', haber: 90_000 },
    ]);
    expect(plan).toMatchObject({
      partida: {
        accesoria: true,
        soloConPartidaVigente: true,
        haberDelOrigen: { marca: 'Pérdida sin acta' },
        origen: { modulo: 'cultivos.perdidas', documentoId: 'p-1' },
      },
    });
  });

  it('sin monto no hay partida', () => {
    expect(planear(0)).toMatchObject({ tipo: 'sin_partida' });
  });

  it('solo la pérdida de este año hace partida: la de un año anterior deja el aviso', () => {
    expect(planear(90_000, '2026-01-01', '2026-12-31')).toMatchObject({ tipo: 'partida' });
    expect(planear(90_000, '2026-12-31', '2027-01-01')).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2027-01-01',
      aviso: 'soporte_de_ejercicio_anterior',
    });
  });
});

describe('ajustes de división por variación (§9.3)', () => {
  const ajuste = {
    ...base,
    cicloId: 'cede',
    cultivoId: 'maiz',
    claseDeCiclo: 'anual',
    ajusteId: 'aj-1',
    divisionId: 'd-1',
    cicloNuevoId: 'recibe',
    cultivoNuevoId: 'frijol',
    claseDeCicloNuevo: 'anual',
    destinoNuevoId: null,
    tipoDeInventario: 'insumos',
    montoCentavos: 5_000,
  };

  it('a variación: Debe variación y Haber en proceso del ciclo que cede', () => {
    const plan = new ReglaDeAjusteDeDivisionAVariacion().planear(
      evento('cultivos.ajuste_de_division_a_variacion', ajuste),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', haber: 5_000 },
      { rol: 'variacion_de_produccion_agricola', debe: 5_000 },
    ]);
  });

  it('desde variación: Debe en proceso del que recibe y Haber variación; con signo negativo, al revés', () => {
    const desde = new ReglaDeAjusteDeDivisionDesdeVariacion().planear(
      evento('cultivos.ajuste_de_division_desde_variacion', ajuste),
    );
    const negativo = new ReglaDeAjusteDeDivisionDesdeVariacion().planear(
      evento('cultivos.ajuste_de_division_desde_variacion', { ...ajuste, montoCentavos: -5_000 }),
    );

    expect(lineasDe(desde)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'frijol', debe: 5_000 },
      { rol: 'variacion_de_produccion_agricola', haber: 5_000 },
    ]);
    expect(lineasDe(negativo)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'frijol', haber: 5_000 },
      { rol: 'variacion_de_produccion_agricola', debe: 5_000 },
    ]);
  });
});
