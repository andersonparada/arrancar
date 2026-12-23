import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas, PartidaPlanificada } from '../plan-de-hecho.js';
import { ReglaDeMarcaDeInventarioCambiada } from './libro-de-compras-marca.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set([2025]),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

function planear(datos: object, esNota = false): PartidaPlanificada {
  const plan = new ReglaDeMarcaDeInventarioCambiada().planear(
    {
      id: 'e',
      nombre: 'libro-de-compras.marca_de_inventario_cambiada',
      version: 1,
      ocurridoEn: new Date('2026-03-01'),
      datos: {
        documentoId: 'd',
        lineaId: 'l',
        conceptoId: 'c',
        esNotaDeCredito: esNota,
        costoCentavos: 1_120_00,
        ivaNoAcreditableCentavos: 120_00,
        fecha: '2026-03-01',
        ...datos,
      },
    },
    contexto,
  );
  if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
  return plan.partida;
}

const lineas = ({ lineas: todas }: PartidaPlanificada) => todas.map((l) => [l.rol, l.debe, l.haber]);
const alReves = (filas: unknown[][]) => filas.map(([rol, debe, haber]) => [rol, haber, debe]);

const SALDOS = 'apertura_por_regularizar';
const PUENTE = 'puente_compras_de_inventario';
const descarte = (causaDelDescarte?: string, estabaEnElPuente?: boolean) => ({
  haciaElPuente: false,
  causaDelDescarte,
  estabaEnElPuente,
});
const devolucion = (causaDelDescarte?: string) => ({ haciaElPuente: true, causaDelDescarte });

const AL_GASTO = [
  ['gasto_por_concepto', 1_000_00, 0],
  ['iva_no_acreditable', 120_00, 0],
  [PUENTE, 0, 1_120_00],
];
const A_LOS_SALDOS = [
  [SALDOS, 1_120_00, 0],
  [PUENTE, 0, 1_120_00],
];
const DE_LOS_SALDOS = [
  [PUENTE, 1_120_00, 0],
  [SALDOS, 0, 1_120_00],
];

describe('la causa del descarte decide las cuentas (INV-5d)', () => {
  it('fila 1: sin causa, al gasto y sin esperar, como siempre', () => {
    const partida = planear(descarte());

    expect(lineas(partida)).toEqual(AL_GASTO);
    expect(partida.segunElOrigen).toBeUndefined();
  });

  it.each([
    { caso: 'fila 2, «Es un gasto»', datos: descarte('gasto', true), esperadas: AL_GASTO },
    {
      caso: 'fila 3, ya está en los saldos iniciales',
      datos: descarte('saldos_iniciales', true),
      esperadas: A_LOS_SALDOS,
    },
    { caso: 'fila 3, sin decir si estaba en el puente', datos: descarte('saldos_iniciales'), esperadas: A_LOS_SALDOS },
    {
      caso: 'fila 7, se devuelve lo que estaba contado',
      datos: devolucion('saldos_iniciales'),
      esperadas: DE_LOS_SALDOS,
    },
  ])('$caso: espera a la compra, y en una nota va al revés', ({ datos, esperadas }) => {
    const partida = planear(datos);

    expect(lineas(partida)).toEqual(esperadas);
    const puente = partida.lineas.filter((l) => l.rol === PUENTE);
    const lado = puente[0]!.debe > 0 ? 'debe' : 'haber';
    expect(partida.segunElOrigen).toMatchObject({ lado, ejercicioAnterior: puente, recogidoPorLaApertura: puente });
    expect(lineas(planear(datos, true)).sort()).toEqual(alReves(esperadas).sort());
  });

  it('fila 4: del gasto a la transitoria, compensada si la recogió la apertura y con su motivo', () => {
    const partida = planear(descarte('saldos_iniciales', false));

    expect(lineas(partida)).toEqual([
      [SALDOS, 1_120_00, 0],
      ['gasto_por_concepto', 0, 1_000_00],
      ['iva_no_acreditable', 0, 120_00],
    ]);
    expect(partida.soloSiCambiaDeCuenta).toBe(true);
    expect(partida.segunElOrigen?.ejercicioAnterior[0]?.rol).toBe('otros_ingresos');
    expect(partida.segunElOrigen?.recogidoPorLaApertura.map((l) => [l.rol, l.debe, l.haber])).toEqual([
      [SALDOS, 0, 1_120_00],
    ]);
    expect(partida.segunElOrigen?.motivoSiLaRecogioLaApertura).toContain('no la tenga además como gasto');
    expect(partida.glosa).toContain('ya está en los saldos iniciales');
  });

  it('fila 4 en una nota: la transitoria en el Haber y, recogida, se compensa', () => {
    const partida = planear(descarte('saldos_iniciales', false), true);

    expect(lineas(partida).at(-1)).toEqual([SALDOS, 0, 1_120_00]);
    expect(partida.segunElOrigen?.recogidoPorLaApertura.map((l) => [l.rol, l.debe, l.haber])).toEqual([
      [SALDOS, 1_120_00, 0],
    ]);
  });

  it.each([undefined, 'gasto'])('filas 5 y 6: al devolver con causa %s, la regla de siempre', (causa) => {
    const partida = planear(devolucion(causa));

    expect(lineas(partida)[0]).toEqual([PUENTE, 1_120_00, 0]);
    expect(lineas(partida)).toContainEqual(['gasto_por_concepto', 0, 1_000_00]);
    expect(partida.segunElOrigen?.motivoSiLaRecogioLaApertura).toBeUndefined();
  });
});
