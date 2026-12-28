import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  asignadoDe,
  diasDeJornal,
  entradaDeJornalero,
  novedadDe,
  reciboDe,
  tramoDe,
  SEMANA,
} from './entrada-de-ejemplo.soporte.js';
import type { AsuetoDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import type { ReciboCalculado } from './salida.js';
import { NADA_PAGADO } from './ya-pagado.js';

/** La semana va del lunes 2 al domingo 8 de marzo de 2026; el asueto de prueba cae el miércoles 4. */
const ASUETO: AsuetoDeCalculo = {
  fecha: '2026-03-04',
  nombre: 'Asueto de prueba',
  medioDia: false,
  aplicaA: 'todos',
  origen: 'ley',
};
const PRIMER_DIA = 'PRIMER_DIA_INCAP';

const suspension = (fecha: string, cantidad: string): NovedadDeCalculo =>
  novedadDe({ fecha, clase: 'ausencia', motivoDeAusencia: 'suspension_igss', conceptoId: null, cantidad });

const sinCobertura = (fecha: string, cantidad: string): NovedadDeCalculo => ({
  ...suspension(fecha, cantidad),
  motivoDeAusencia: 'suspension_sin_cobertura_igss',
});

/** La semana anterior trabajada de lunes a sábado: promedio diario Q110.00. */
const entrada = (novedades: NovedadDeCalculo[], cambios: Partial<EntradaDeCalculo> = {}) =>
  entradaDeJornalero({ novedades, novedadesPrevias: diasDeJornal(6, '2026-02-23'), asuetos: [ASUETO], ...cambios });

const conSetting = (novedades: NovedadDeCalculo[], hasta: number) => {
  const base = entrada(novedades);
  return { ...base, configuracion: { ...base.configuracion, asuetoEnSuspensionHastaElDia: hasta } };
};

const montos = (recibo: ReciboCalculado, codigo: string) =>
  recibo.lineas.filter((linea) => linea.codigo === codigo).map((linea) => linea.monto);
const avisos = (recibo: ReciboCalculado) => recibo.avisos.map(({ codigo }) => codigo);

describe('el asueto dentro de una suspensión (SUSP-1)', () => {
  it('suspensión que empieza antes: el asueto no se paga, ni acredita, ni da bonificación; el primer día sí', () => {
    const recibo = reciboDe(entrada([...diasDeJornal(1), suspension('2026-03-03', '4')]));

    expect(montos(recibo, 'ASUETO')).toEqual([]);
    expect(montos(recibo, PRIMER_DIA)).toEqual([11_000]);
    expect(recibo.avisos).toContainEqual({ codigo: 'asueto_en_suspension', detalle: '2026-03-04' });
    // Lunes + primer día = 2 acreditados: séptimo 220 ÷ 6; bonificación por 2 + 2/6 días.
    expect(montos(recibo, 'SEPTIMO')).toEqual([3_667]);
    expect(recibo.diasPagados).toBe('2.33');
    expect(montos(recibo, 'BONIF_INCENTIVO')).toEqual([1_944]);
  });

  it('suspensión que empieza el día del asueto: un solo pago', () => {
    const recibo = reciboDe(entrada([...diasDeJornal(2), suspension('2026-03-04', '2')]));

    expect(montos(recibo, 'ASUETO')).toEqual([11_000]);
    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
    expect(avisos(recibo)).not.toContain('asueto_en_suspension');
    expect(recibo.lineas.find(({ codigo }) => codigo === 'ASUETO')?.fecha).toBe('2026-03-04');
  });

  it('suspensión que empieza después: el asueto se paga como siempre y el primer día también', () => {
    const recibo = reciboDe(entrada([...diasDeJornal(2), suspension('2026-03-05', '2')]));

    expect(montos(recibo, 'ASUETO')).toEqual([11_000]);
    expect(montos(recibo, PRIMER_DIA)).toEqual([11_000]);
    expect(recibo.lineas.find(({ codigo }) => codigo === 'ASUETO')?.fecha).toBeNull();
    // 2 laborados + asueto + primer día + 4/6 de séptimo.
    expect(recibo.diasPagados).toBe('4.67');
  });

  it('con el ajuste en 3 se pagan los días de espera; en 2, el tercero no', () => {
    const desdeElLunes = [suspension('2026-03-02', '5')];

    expect(montos(reciboDe(conSetting(desdeElLunes, 3)), 'ASUETO')).toEqual([11_000]);
    expect(montos(reciboDe(conSetting(desdeElLunes, 2)), 'ASUETO')).toEqual([]);
  });

  it('sin cobertura del IGSS no se paga el asueto ni hay primer día, aunque el ajuste sea 3', () => {
    const recibo = reciboDe(conSetting([...diasDeJornal(1), sinCobertura('2026-03-04', '1')], 3));

    expect(montos(recibo, 'ASUETO')).toEqual([]);
    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
    expect(avisos(recibo)).toContain('asueto_en_suspension');
  });

  it('suspensión que viene de la semana anterior: ni asueto ni otro primer día', () => {
    const recibo = reciboDe(
      entrada(diasDeJornal(1, '2026-03-06'), {
        novedadesPrevias: [...diasDeJornal(3, '2026-02-23'), suspension('2026-02-27', '7')],
      }),
    );

    expect(montos(recibo, 'ASUETO')).toEqual([]);
    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
  });

  it('una semana sin suspensión no cambia con el ajuste', () => {
    const novedades = diasDeJornal(5);

    expect(reciboDe(conSetting(novedades, 3))).toEqual(reciboDe(entrada(novedades)));
    expect(montos(reciboDe(entrada(novedades)), 'ASUETO')).toEqual([11_000]);
  });
});

describe('el primer día de la incapacidad a quien no cobra sueldo (SUSP-1)', () => {
  const sinAsueto = (novedades: NovedadDeCalculo[], cambios: Partial<EntradaDeCalculo> = {}) =>
    entrada(novedades, { asuetos: [], ...cambios });

  it('solo con la suspensión hay recibo: el día y su séptimo', () => {
    const recibo = reciboDe(sinAsueto([suspension('2026-03-02', '6')]));

    expect(montos(recibo, PRIMER_DIA)).toEqual([11_000]);
    expect(recibo.bases.seguridadSocial).toBe(12_833);
    expect(avisos(recibo)).toContain('primer_dia_de_incapacidad');
  });

  it('no se paga dos veces el día que trabajó o tuvo permiso', () => {
    const permiso = novedadDe({
      fecha: '2026-03-03',
      clase: 'ausencia',
      motivoDeAusencia: 'permiso_con_goce',
      conceptoId: null,
    });

    expect(montos(reciboDe(sinAsueto([...diasDeJornal(2), suspension('2026-03-03', '2')])), PRIMER_DIA)).toEqual([]);
    expect(montos(reciboDe(sinAsueto([permiso, suspension('2026-03-03', '2')])), PRIMER_DIA)).toEqual([]);
  });

  it('en descanso no sale aparte y se avisa', () => {
    const recibo = reciboDe(sinAsueto([...diasDeJornal(6), suspension('2026-03-08', '3')]));

    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
    expect(recibo.avisos).toContainEqual({ codigo: 'primer_dia_en_descanso', detalle: '2026-03-08' });
  });

  it('destajo sin semana anterior ni mínimo: avisa para ponerlo a mano', () => {
    const destajo = {
      ...CONDICION_DE_JORNAL,
      tipoDePago: 'destajo' as const,
      salarioBase: null,
      unidadDelSalario: null,
    };
    const recibo = reciboDe(
      sinAsueto([...diasDeJornal(1), suspension('2026-03-03', '2')], {
        novedadesPrevias: [],
        tramos: [tramoDe(SEMANA, destajo, [asignadoDe('jornal', { valor: '110.00' })])],
      }),
    );

    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
    expect(recibo.avisos).toContainEqual({ codigo: 'primer_dia_sin_calcular', detalle: '2026-03-03' });
  });

  it('nunca bajo el mínimo de su fecha donde el complemento la cubre', () => {
    const base = sinAsueto([{ ...suspension('2026-03-03', '2'), minimoDiario: 12_000 }]);
    const configuracion = { ...base.configuracion, complementoAlMinimo: 'todos' as const };

    expect(montos(reciboDe({ ...base, configuracion }), PRIMER_DIA)).toEqual([12_000]);
  });

  it('a sueldo semanal no hay línea aparte, y el asueto de su primer día ya va en el sueldo', () => {
    const semanal = { ...CONDICION_DE_SUELDO, unidadDelSalario: 'semana' as const, salarioBase: 70_000 };
    const recibo = reciboDe(
      entrada([suspension('2026-03-04', '2')], {
        tramos: [tramoDe(SEMANA, semanal, [asignadoDe('sueldo_ordinario')])],
      }),
    );

    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
    expect(montos(recibo, 'ASUETO')).toEqual([]);
    expect(avisos(recibo)).not.toContain('asueto_en_suspension');
  });
});

describe('la complementaria mira lo que ya tomó la ordinaria (SUSP-1)', () => {
  const complementaria = (cambios: Partial<EntradaDeCalculo['yaPagado']>) =>
    entrada(diasDeJornal(1, '2026-03-05'), {
      complementaria: true,
      condicionesDeOtrasFechas: [],
      yaPagado: { ...NADA_PAGADO, ...cambios },
    });

  it('no paga el asueto que la suspensión ya tomada dejó sin pagar, ni un primer día ya tomado', () => {
    const recibo = reciboDe(complementaria({ novedades: [suspension('2026-03-03', '2')] }));

    expect(montos(recibo, 'ASUETO')).toEqual([]);
    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
  });

  it('no paga otra vez un primer día que otra planilla pagó', () => {
    const base = complementaria({ primerDia: new Map([['2026-03-03', 11_000]]) });
    const recibo = reciboDe({ ...base, novedades: [...base.novedades, suspension('2026-03-03', '1')] });

    expect(montos(recibo, PRIMER_DIA)).toEqual([]);
  });

  it('una incapacidad olvidada sí paga su primer día', () => {
    const base = complementaria({});
    const recibo = reciboDe({ ...base, novedades: [suspension('2026-03-03', '1')] });

    expect(montos(recibo, PRIMER_DIA)).toEqual([11_000]);
  });
});
