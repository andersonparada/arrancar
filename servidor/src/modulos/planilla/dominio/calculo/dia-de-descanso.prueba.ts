import { describe, expect, it } from 'vitest';
import { asuetoDe, marzo, permisoEn, semanaDeMarzo } from './dia-de-descanso.soporte.js';
import { montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import type { EntradaDeCalculo } from './entrada.js';

const septimoDe = (cambios: Partial<EntradaDeCalculo>) => montoDe(reciboDe(semanaDeMarzo(cambios)), 'SEPTIMO');
const miercoles = [asuetoDe('2026-03-04')];

/** PL-DESC-a, punto 1: solo bajan el séptimo las faltas y los permisos sin goce. */
describe('séptimo en semana con asueto o permiso con goce (§24)', () => {
  it('5 días y un asueto: Q758.16 ÷ 6 = Q126.36, y el recibo de la decisión', () => {
    const recibo = reciboDe(semanaDeMarzo({ novedades: marzo(2, 3, 5, 6, 7), asuetos: miercoles }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_636);
    expect(recibo.devengado - montoDe(recibo, 'BONIF_INCENTIVO')).toBe(88_452);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(5_833);
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(4_272);
    // El estudio suma las tres tasas (12.67 % = Q112.07); el recibo redondea cada línea: 94.38 + 8.85 + 8.85 = Q112.08.
    expect(montoDe(recibo, 'IGSS_PATRONAL') + montoDe(recibo, 'IRTRA') + montoDe(recibo, 'INTECAP')).toBe(11_208);
    expect(recibo.lineas.find(({ codigo }) => codigo === 'SEPTIMO')).toMatchObject({
      base: 75_816,
      cantidad: '6.00',
      valor: '6',
    });
  });

  it('5 días y un permiso con goce: Q126.36', () => {
    expect(septimoDe({ novedades: [...marzo(2, 3, 5, 6, 7), permisoEn('2026-03-04')] })).toBe(12_636);
  });

  it('con la variable apagada el permiso con goce rebaja el séptimo como una falta: Q105.30', () => {
    const base = semanaDeMarzo({ novedades: [...marzo(2, 3, 5, 6, 7), permisoEn('2026-03-04')] });
    const configuracion = { ...base.configuracion, permisoConGoceAcredita: false };

    expect(montoDe(reciboDe({ ...base, configuracion }), 'SEPTIMO')).toBe(10_530);
  });

  it('4 días, asueto y una falta: Q631.80 ÷ 6 = Q105.30', () => {
    expect(septimoDe({ novedades: marzo(2, 3, 5, 6), asuetos: miercoles })).toBe(10_530);
  });

  it('5 días, uno de ellos el asueto trabajado, y una falta: el día y el asueto entran en la base, Q126.36 (QA-17)', () => {
    const recibo = reciboDe(semanaDeMarzo({ novedades: marzo(2, 3, 4, 5, 6), asuetos: miercoles }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_636);
    // Quien trabaja el asueto lo cobra aparte, como hasta ahora.
    expect(montoDe(recibo, 'ASUETO')).toBe(12_636);
  });

  it('3 días y 3 asuetos: Q126.36', () => {
    const asuetos = ['2026-03-05', '2026-03-06', '2026-03-07'].map((fecha) => asuetoDe(fecha));

    expect(septimoDe({ novedades: marzo(2, 3, 4), asuetos })).toBe(12_636);
  });

  it('5 días y una falta: Q105.30', () => {
    expect(septimoDe({ novedades: marzo(2, 3, 4, 5, 6) })).toBe(10_530);
  });

  it('el asueto que cae en el descanso se paga aparte y no tapa la falta: Q105.30', () => {
    const recibo = reciboDe(semanaDeMarzo({ novedades: marzo(2, 3, 4, 5, 6), asuetos: [asuetoDe('2026-03-08')] }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(10_530);
    expect(montoDe(recibo, 'ASUETO')).toBe(12_636);
  });

  it('con semana de 5 días el sábado es descanso: su asueto no tapa la falta del viernes', () => {
    const base = semanaDeMarzo({ novedades: marzo(2, 3, 4, 5), asuetos: [asuetoDe('2026-03-07')] });
    const configuracion = { ...base.configuracion, septimoDiasDeLaSemana: 5 as const };

    // 4 × Q126.36 ÷ 5 = Q101.09
    expect(montoDe(reciboDe({ ...base, configuracion }), 'SEPTIMO')).toBe(10_109);
  });

  it('6 permisos con goce: Q126.36, en una sola novedad o en seis', () => {
    expect(septimoDe({ novedades: [permisoEn('2026-03-02', '6.00')] })).toBe(12_636);
    expect(septimoDe({ novedades: [2, 3, 4, 5, 6, 7].map((dia) => permisoEn(`2026-03-0${dia}`)) })).toBe(12_636);
  });

  it('un permiso de varios días no gasta en el asueto: Q126.36 y un día de bonificación por el séptimo', () => {
    const recibo = reciboDe(semanaDeMarzo({ novedades: [permisoEn('2026-03-02', '5.00')], asuetos: miercoles }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_636);
    // 5 de permiso, el asueto y el séptimo, a Q8.33.
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(5_833);
  });

  it('un permiso de varios días que empieza en el asueto tampoco gasta en él', () => {
    const novedades = [...marzo(2, 3, 7), permisoEn('2026-03-04', '2.00')];

    expect(septimoDe({ novedades, asuetos: miercoles })).toBe(12_636);
  });

  it('en el medio asueto el permiso de varios días gasta solo medio día', () => {
    const asuetos = [asuetoDe('2026-03-04', { medioDia: true })];

    expect(septimoDe({ novedades: [permisoEn('2026-03-02', '5.50')], asuetos })).toBe(12_636);
  });

  it('el permiso de un día puesto en el asueto no se corre a tapar la falta del jueves: Q105.30', () => {
    const novedades = [...marzo(2, 3, 6, 7), permisoEn('2026-03-04')];

    expect(septimoDe({ novedades, asuetos: miercoles })).toBe(10_530);
  });

  it('solo el asueto, sin trabajar en toda la semana: no hay séptimo', () => {
    const recibo = reciboDe(semanaDeMarzo({ asuetos: miercoles }));

    expect(montoDe(recibo, 'ASUETO')).toBe(12_636);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(0);
  });

  it('el medio asueto acredita medio día; con medio día trabajado completa el día', () => {
    const asuetos = [asuetoDe('2026-03-04', { medioDia: true })];
    const sinTrabajarLaOtraMitad = septimoDe({ novedades: marzo(2, 3, 5, 6, 7), asuetos });
    const medio = { ...marzo(4)[0]!, cantidad: '0.50' };

    // (5 × 126.36 + 63.18) ÷ 6 = Q115.83
    expect(sinTrabajarLaOtraMitad).toBe(11_583);
    expect(septimoDe({ novedades: [...marzo(2, 3, 5, 6, 7), medio], asuetos })).toBe(12_636);
  });

  it('la complementaria paga la diferencia del séptimo sin repetir el asueto: Q126.36 − Q105.30', () => {
    const ordinaria = reciboDe(semanaDeMarzo({ novedades: marzo(2, 3, 5, 6), asuetos: miercoles }));
    const complementaria = reciboDe(
      semanaDeMarzo({
        novedades: marzo(7),
        asuetos: miercoles,
        complementaria: true,
        yaPagado: {
          novedades: marzo(2, 3, 5, 6),
          septimo: new Map([['2026-03-02', { monto: 10_530, laborados: '5.00' }]]),
          asueto: new Map([['2026-03-02', 12_636]]),
          asuetoPorFecha: new Map(),
          primerDia: new Map(),
          asuetosEnSuspension: new Set(),
          complementos: new Map(),
          septimoEnVacaciones: new Map(),
        },
      }),
    );

    expect(ordinaria.lineas.find(({ codigo }) => codigo === 'SEPTIMO')?.cantidad).toBe('5.00');
    expect(montoDe(complementaria, 'SEPTIMO')).toBe(2_106);
    expect(montoDe(complementaria, 'ASUETO')).toBe(0);
    // 1 día de jornal y 1/6 de séptimo, a Q8.33.
    expect(complementaria.diasPagados).toBe('1.17');
  });
});
