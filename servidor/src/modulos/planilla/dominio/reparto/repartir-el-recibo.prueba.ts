import { describe, expect, it } from 'vitest';
import {
  MINIMO_2027,
  dia,
  entradaDelCaso,
  horas,
  jornalDe,
  tarea,
  type Caso,
} from '../calculo/complementos.soporte.js';
import { reciboDe, SEMANA } from '../calculo/entrada-de-ejemplo.soporte.js';
import { repartirElRecibo, type RepartoDelRecibo } from './repartir-el-recibo.js';
import type { RenglonParaRepartir, TarjetaParaRepartir, TrabajoDeLaPersona } from './tipos.js';

const FECHA = '2026-03-02';
const PERSONA = { destino: 'administracion', localidadId: 'finca-de-la-persona', departamentoId: 'area' } as const;

const tarjeta = (tarjetaId: string, orden: number, cambios: Partial<TarjetaParaRepartir> = {}) => ({
  tarjetaId,
  fecha: FECHA,
  orden,
  localidadId: 'finca-de-la-persona',
  destinoDeLaLabor: null,
  enSiembra: false,
  ...cambios,
});

type DatosDeRenglon = Partial<Omit<RenglonParaRepartir, 'tarjeta'>> & { tarjeta: TarjetaParaRepartir };

const renglon = (datos: DatosDeRenglon): RenglonParaRepartir => ({
  renglonId: `renglon-${datos.tarjeta.tarjetaId}`,
  asistenciaId: 'asistencia',
  novedadId: null,
  forma: 'dia',
  parte: 10_000,
  cuentaDelDia: 10_000,
  conSueldo: false,
  ...datos,
});

/** El recibo del caso, repartido entre los renglones; las novedades toman la fecha de las del caso. */
function repartido(caso: Caso, renglones: RenglonParaRepartir[], conCultivos = true) {
  const recibo = reciboDe(entradaDelCaso(caso));
  const trabajo: TrabajoDeLaPersona = {
    renglones,
    novedades: caso.novedades.map(({ id, fecha, clase }) => {
      return { id, fecha, clase, asistenciaId: 'asistencia', documentoDeOrigenId: 'asistencia' };
    }),
    anteriores: [],
  };
  const reparto = repartirElRecibo(
    { lineas: recibo.lineas, diasPagados: recibo.diasPagados, periodo: SEMANA, persona: PERSONA },
    { trabajo, conCultivos },
  );
  return { recibo, reparto };
}

/** Lo que de las líneas de un concepto va a cada tarjeta (`persona`, lo que no es de ninguna). */
function partesDe(
  { recibo, reparto }: { recibo: ReturnType<typeof reciboDe>; reparto: RepartoDelRecibo },
  codigo: string,
) {
  const suma: Record<string, number> = {};
  recibo.lineas.forEach((linea, i) => {
    if (linea.codigo !== codigo) return;
    for (const { tarjetaId, monto } of reparto.partesPorLinea[i]!) {
      suma[tarjetaId ?? 'persona'] = (suma[tarjetaId ?? 'persona'] ?? 0) + monto;
    }
  });
  return suma;
}

/** Caso 7 del diseño: medio jornal de Q120, tres tareas a Q25 y dos horas a Q16. */
const casoSiete = () => {
  const novedades = [
    dia({ id: 'jornal', fecha: FECHA, cantidad: '0.50', parteDelDia: '0.5000' }),
    tarea('25.00', { id: 'tareas', fecha: FECHA, cantidad: '3.00', parteDelDia: '0.2500' }),
    horas('2.00', { id: 'horas', fecha: FECHA, precio: '16.00', parteDelDia: '0.2500' }),
  ];
  const renglones = [
    renglon({ tarjeta: tarjeta('a', 1), novedadId: 'jornal', parte: 5000 }),
    renglon({ tarjeta: tarjeta('b', 2), novedadId: 'tareas', forma: 'destajo', parte: 2500 }),
    renglon({ tarjeta: tarjeta('c', 3), novedadId: 'horas', forma: 'hora', parte: 2500 }),
  ];
  return repartido({ novedades, condicion: jornalDe(12_000) }, renglones);
};

describe('el reparto de un recibo por labor (PL-11a)', () => {
  it('lo de cada forma de pago va a su labor y el séptimo sigue lo ganado en la semana (casos 7 y 8)', () => {
    const caso = casoSiete();

    expect(partesDe(caso, 'JORNAL')).toEqual({ a: 6000 });
    expect(partesDe(caso, 'DESTAJO')).toEqual({ b: 7500 });
    expect(partesDe(caso, 'HORA_ORD')).toEqual({ c: 3200 });
    expect(partesDe(caso, 'SEPTIMO')).toEqual({ a: 1000, b: 1250, c: 533 });
  });

  it('cada línea suma exactamente y el resumen cuadra con lo devengado, los aportes y las provisiones', () => {
    const { recibo, reparto } = casoSiete();

    recibo.lineas.forEach((linea, i) => {
      expect(reparto.partesPorLinea[i]!.reduce((suma, { monto }) => suma + monto, 0)).toBe(linea.monto);
    });
    const total = reparto.costos.reduce((suma, { salarial, cargas }) => suma + salarial + cargas, 0);
    expect(total).toBe(recibo.devengado + recibo.aportes + recibo.provisiones);
    expect(reparto.costos.map(({ tarjetaId, jornales }) => [tarjetaId, jornales])).toEqual(
      expect.arrayContaining([
        [null, null],
        ['a', 0.5],
        ['b', 0.25],
        ['c', 0.25],
      ]),
    );
  });

  it('medio día cortado por la lluvia a jornal: la mitad a la labor y la mitad al destino de la persona', () => {
    const novedades = [dia({ id: 'jornal', fecha: FECHA, cantidad: '1.00' })];
    const renglones = [renglon({ tarjeta: tarjeta('a', 1), novedadId: 'jornal', parte: 5000 })];

    const caso = repartido({ novedades, condicion: jornalDe(13_000) }, renglones);

    expect(partesDe(caso, 'JORNAL')).toEqual({ a: 6500, persona: 6500 });
  });

  const medioDiaDeTareas = (cambios: { parteGarantizada: string | null; jornal?: number }) => {
    const novedades = [
      tarea('50.00', {
        id: 'tareas',
        fecha: FECHA,
        parteDelDia: '0.5000',
        parteGarantizada: cambios.parteGarantizada,
        minimoDiario: MINIMO_2027,
      }),
    ];
    const renglones = [renglon({ tarjeta: tarjeta('a', 1), novedadId: 'tareas', forma: 'destajo', parte: 5000 })];
    const condicion = cambios.jornal === undefined ? {} : { condicion: jornalDe(cambios.jornal) };
    return repartido({ novedades, ...condicion }, renglones);
  };

  it('del complemento de un día cortado, lo que faltó a la labor es de la labor y el tiempo perdido no (caso 11)', () => {
    expect(partesDe(medioDiaDeTareas({ parteGarantizada: '1.0000' }), 'COMPL_MINIMO')).toEqual({
      a: 1318,
      persona: 6318,
    });
  });

  it('con jornal pactado, de Q130.00 van Q65.00 a la labor y Q65.00 a tiempo perdido (caso 35)', () => {
    const caso = medioDiaDeTareas({ parteGarantizada: '1.0000', jornal: 13_000 });

    const deLaLabor = (partesDe(caso, 'COMPL_MINIMO').a ?? 0) + (partesDe(caso, 'COMPL_JORNAL').a ?? 0);
    const perdido = (partesDe(caso, 'COMPL_MINIMO').persona ?? 0) + (partesDe(caso, 'COMPL_JORNAL').persona ?? 0);
    expect([deLaLabor, perdido]).toEqual([1500, 6500]);
  });

  it('toda tarjeta de siembra es de producción con Cultivos, aunque la persona sea de administración', () => {
    const novedades = [dia({ id: 'jornal', fecha: FECHA, cantidad: '1.00' })];
    const enSiembra = tarjeta('a', 1, { enSiembra: true, localidadId: 'otra-finca', destinoDeLaLabor: 'ventas' });
    const renglones = [renglon({ tarjeta: enSiembra, novedadId: 'jornal' })];
    const caso = { novedades, condicion: jornalDe(13_000) };

    const [, conCultivos] = repartido(caso, renglones).reparto.costos;
    const [, sinCultivos] = repartido(caso, renglones, false).reparto.costos;

    expect(conCultivos).toMatchObject({
      tarjetaId: 'a',
      destino: 'produccion',
      moduloDeRubro: 'cultivos',
      localidadDeDestinoId: 'otra-finca',
      departamentoId: null,
      // Con su séptimo y su bonificación.
      salarial: 16_139,
    });
    expect(sinCultivos).toMatchObject({ destino: 'produccion', moduloDeRubro: null });
  });

  it('el trabajo común del campo es producción de Cultivos y la labor sin destino toma el de la persona', () => {
    const novedades = [dia({ id: 'jornal', fecha: FECHA, cantidad: '1.00' })];
    const renglones = [
      renglon({ tarjeta: tarjeta('a', 1, { destinoDeLaLabor: 'comun_del_campo' }), novedadId: 'jornal', parte: 5000 }),
      renglon({ tarjeta: tarjeta('b', 2), novedadId: 'jornal', parte: 5000 }),
    ];

    const { costos } = repartido({ novedades, condicion: jornalDe(13_000) }, renglones).reparto;

    expect(costos.slice(1).map(({ destino, moduloDeRubro }) => [destino, moduloDeRubro])).toEqual([
      ['produccion', 'cultivos'],
      ['administracion', null],
    ]);
  });

  it('sin días de cuadrilla todo va a la persona, en una sola fila', () => {
    const caso = repartido({ novedades: [dia({ id: 'jornal', fecha: FECHA })], condicion: jornalDe(13_000) }, []);

    expect(caso.reparto.costos).toEqual([expect.objectContaining({ tarjetaId: null, destino: 'administracion' })]);
    expect(caso.reparto.partesPorLinea.every((partes) => partes.length === 1)).toBe(true);
  });
});
