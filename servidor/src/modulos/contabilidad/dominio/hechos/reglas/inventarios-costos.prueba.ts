import { describe, expect, it } from 'vitest';
import { catalogoDeReglasDeContabilizacion } from '../reglas-de-contabilizacion.js';
import type { ContextoDeReglas, EventoParaRegla, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const planDe = (nombre: string, datos: object, version = 2): PlanDeHecho => {
  const evento: EventoParaRegla = {
    id: 'ev',
    nombre: `inventarios.${nombre}`,
    version,
    datos: { empresaId: 'e', documentoId: 'd', numero: 7, fecha: '2026-03-01', ...datos },
    ocurridoEn: new Date('2026-03-01T12:00:00Z'),
  };
  return catalogoDeReglasDeContabilizacion().de(evento.nombre)!.planear(evento, contexto);
};

const partidasDe = (plan: PlanDeHecho): PartidaPlanificada[] => {
  if (plan.tipo === 'partidas' || plan.tipo === 'en_espera') return plan.partidas;
  return plan.tipo === 'partida' ? [plan.partida] : [];
};

/** «rol:llave debe/haber» de cada línea de una partida. */
const lineas = (partida: PartidaPlanificada) =>
  partida.lineas.map((l) => `${l.rol}:${l.llave ?? ''} ${l.debe}/${l.haber}`);

const salida = (cambios: object = {}) => ({
  movimientoId: 'm',
  documentoId: 'doc-salida',
  clase: 'salida_por_consumo',
  fecha: '2026-02-10',
  tipoDeInventario: 'suministros',
  destino: 'gasto',
  causa: null,
  conSoporte: null,
  conceptoDeGastoId: 'k',
  localidadId: null,
  departamentoId: null,
  activoFijoId: null,
  moduloDeOrigen: null,
  ...cambios,
});

const flete = (porSalida: object[], cambios: object = {}) =>
  planDe('costo_ajustado', {
    clase: 'costo_adicional',
    documentoDeCompraId: 'factura',
    moduloDeOrigen: null,
    ajusteDeLoSalido: 'segun_destino',
    renglones: [{ tipoDeInventario: 'suministros', lineaEnPuente: true, costoCentavos: 600 }],
    repartos: [
      {
        movimientoDeEntradaId: 'e',
        absorbidoCentavos: 600,
        aResultadosCentavos: 400,
        tipoDeInventario: 'suministros',
        porSalida,
        sinSalidaCentavos: 0,
      },
    ],
    ...cambios,
  });

describe('Inventarios: costo adicional y rebaja (versión 2)', () => {
  it('lo absorbido al inventario y lo consumido a su concepto, contra el puente', () => {
    const plan = flete([{ ...salida(), montoCentavos: 400 }]);

    expect(lineas(partidasDe(plan)[0]!)).toEqual([
      'inventario:suministros 600/0',
      'gasto_por_concepto:k 400/0',
      'puente_compras_de_inventario: 0/1000',
    ]);
  });

  it('con la opción, lo ya salido va al costo de ventas, menos el retiro del dueño', () => {
    const retiro = salida({ clase: 'salida_especial', destino: null, causa: 'retiro_del_dueno' });
    const plan = flete(
      [
        { ...salida(), montoCentavos: 300 },
        { ...retiro, montoCentavos: 100 },
      ],
      { ajusteDeLoSalido: 'costo_de_ventas' },
    );

    expect(lineas(partidasDe(plan)[0]!)).toEqual([
      'inventario:suministros 600/0',
      'costo_de_ventas:suministros 300/0',
      'retiros_del_propietario: 100/0',
      'puente_compras_de_inventario: 0/1000',
    ]);
  });

  it('un flete con su línea en el gasto abona ese gasto y depende de la factura', () => {
    const plan = flete([{ ...salida(), montoCentavos: 400 }], {
      renglones: [{ tipoDeInventario: 'suministros', lineaEnPuente: false, conceptoDeGastoId: 'fletes' }],
    });
    const partida = partidasDe(plan)[0]!;

    expect(lineas(partida).at(-1)).toBe('gasto_por_concepto:fletes 0/1000');
    expect(partida.segunElOrigen?.ejercicioAnterior.map((l) => `${l.rol} ${l.haber}`)).toEqual(['otros_ingresos 1000']);
  });

  it('una rebaja con nota en el puente carga el puente y abona el inventario y lo consumido', () => {
    const plan = flete([], {
      clase: 'rebaja_de_costo',
      repartos: [
        {
          movimientoDeEntradaId: 'e',
          absorbidoCentavos: -600,
          aResultadosCentavos: -400,
          tipoDeInventario: 'suministros',
          porSalida: [{ ...salida(), montoCentavos: -400 }],
          sinSalidaCentavos: 0,
        },
      ],
    });

    expect(lineas(partidasDe(plan)[0]!)).toEqual([
      'inventario:suministros 0/600',
      'gasto_por_concepto:k 0/400',
      'puente_compras_de_inventario: 1000/0',
    ]);
  });

  it('lo que ordenó un módulo con cuenta propia no se repite, y la versión 1 queda sin partida', () => {
    expect(flete([], { moduloDeOrigen: 'cultivos' }).tipo).toBe('sin_partida');
    expect(planDe('costo_ajustado', { repartos: [], renglones: [] }, 1).tipo).toBe('sin_partida');
  });

  it('espera a la regla de venta si algo de lo ya salido fue una venta, y si la obra ya está en uso', () => {
    const venta = flete([{ ...salida({ clase: 'salida_por_venta' }), montoCentavos: 400 }]);
    const obra = flete([{ ...salida(), montoCentavos: 400 }], { obrasEnUso: ['activo'] });

    expect(venta).toMatchObject({ tipo: 'en_espera', codigo: 'regla_de_venta_pendiente' });
    expect(obra).toMatchObject({ tipo: 'en_espera', codigo: 'obra_en_uso' });
  });
});

const recalculo = (datos: object) =>
  planDe('costo_recalculado', { recalculoId: 'r', diferencias: [], repartos: [], arrastres: [], ...datos });

const diferencia = (cambios: object) => ({
  ...salida(),
  diferenciaCentavos: 80,
  residuoCentavos: 0,
  ...cambios,
});

describe('Inventarios: recálculo del costo (versión 2)', () => {
  it('una partida accesoria por documento, a la cuenta de cada salida y sin la opción', () => {
    const plan = recalculo({
      ajusteDeLoSalido: 'costo_de_ventas',
      diferencias: [
        diferencia({}),
        diferencia({ documentoId: 'devolucion', clase: 'devolucion_a_proveedor', residuoCentavos: 5 }),
        diferencia({ documentoId: 'de-cultivos', moduloDeOrigen: 'cultivos', destino: 'otro_modulo' }),
      ],
    });

    expect(partidasDe(plan).map((p) => [p.origen.documentoId, p.accesoria, lineas(p)])).toEqual([
      ['doc-salida', true, ['gasto_por_concepto:k 80/0', 'inventario:suministros 0/80']],
      ['devolucion', true, ['costo_de_ventas:suministros 85/0', 'inventario:suministros 0/85']],
    ]);
  });

  it('un reparto que cambia mueve el inventario contra las salidas y suma cero', () => {
    const plan = recalculo({
      repartos: [
        {
          documentoId: 'flete',
          fecha: '2026-02-20',
          tipoDeInventario: 'suministros',
          diferenciaAbsorbidoCentavos: -30,
          diferenciaAResultadosCentavos: 30,
          porSalida: [{ ...salida(), montoCentavos: 20 }],
          sinSalidaCentavos: 10,
        },
      ],
    });

    expect(lineas(partidasDe(plan)[0]!)).toEqual([
      'inventario:suministros 0/30',
      'gasto_por_concepto:k 20/0',
      'costo_de_ventas:suministros 10/0',
    ]);
  });

  it('el arrastre entre tipos tiene su propio origen y no es accesorio', () => {
    const plan = recalculo({
      arrastres: [{ deTipo: 'mercaderia', aTipo: 'suministros', fecha: '2026-02-01', diferenciaCentavos: -70 }],
    });
    const partida = partidasDe(plan)[0]!;

    expect(partida.origen).toEqual({ modulo: 'inventarios.recalculos', documentoId: 'r' });
    expect(partida.accesoria).toBeUndefined();
    expect(lineas(partida)).toEqual(['inventario:suministros 0/70', 'inventario:mercaderia 70/0']);
  });

  it('sin nada propio que asentar no hay partida', () => {
    const plan = recalculo({ diferencias: [diferencia({ moduloDeOrigen: 'cultivos' })] });

    expect(plan.tipo).toBe('sin_partida');
  });
});
