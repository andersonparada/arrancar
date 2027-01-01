/** PL-COM-d: lo que depende de en qué orden se aprueban las planillas. */
import { describe, expect, it } from 'vitest';
import { comisionDel, entradaDelAsueto, pagada, reciboCon } from './asueto-de-comision.soporte.js';
import { comisionDe, JUNIO, SOLO_COMISION } from './comisiones.soporte.js';
import { codigosDeAviso, montoDe } from './entrada-de-ejemplo.soporte.js';

const ASUETO = '2027-06-30';
const SEMANA = { desde: '2027-06-28', hasta: '2027-07-04' };
const ANTERIOR = { desde: '2027-06-21', hasta: '2027-06-27' };
const PRIMERA = { desde: '2027-06-01', hasta: '2027-06-15' };
const SEGUNDA = { desde: '2027-06-16', hasta: ASUETO };
const AVISO = 'comision_asueto_semana_anterior';
const semanal = { periodicidad: 'semanal', condicion: SOLO_COMISION } as const;
const esta = comisionDel(comisionDe('2027-07-03', '500.00'), SEMANA);
const laAnterior = comisionDel(comisionDe('2027-06-26', '900.00'), ANTERIOR);

describe('sin la comisión de la semana anterior aprobada', () => {
  it.each([
    ['con la anterior sin aprobar', '2025-01-01'],
    ['en la primera semana que la empresa usa el sistema', '2020-03-02'],
  ])('%s no calla: avisa de qué asueto', (_, inicio) => {
    const recibo = reciboCon(entradaDelAsueto({ ...semanal, periodo: SEMANA, novedades: [esta] }, inicio));

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(0);
    expect(recibo.avisos).toContainEqual({ codigo: AVISO, detalle: ASUETO });
  });

  it('avisa también si esta semana no hubo comisión pero la persona cobra por semana', () => {
    const entrada = entradaDelAsueto({
      ...semanal,
      periodo: SEMANA,
      novedades: [],
      comisiones: [pagada({ desde: '2027-06-07', hasta: '2027-06-13' }, 90_000)],
    });

    expect(codigosDeAviso(reciboCon(entrada))).toContain(AVISO);
  });

  it.each([
    ['la anterior está aprobada', { comisiones: [pagada(ANTERIOR, 90_000)] }, '2025-01-01'],
    ['entró esa semana', {}, SEMANA.desde],
  ])('no avisa si %s', (_, cambios, inicio) => {
    const entrada = entradaDelAsueto({ ...semanal, periodo: SEMANA, novedades: [esta], ...cambios }, inicio);

    expect(codigosDeAviso(reciboCon(entrada))).not.toContain(AVISO);
  });
});

describe('el asueto posterior a la planilla, cuando su ordinaria ya está aprobada', () => {
  const deLaSemanaAnterior = { ...semanal, periodo: ANTERIOR, novedades: [laAnterior] };

  it.each([
    ['la ordinaria de la semana anterior', false],
    ['la complementaria de la semana anterior', true],
  ])('%s paga el de la semana siguiente: Q150.00', (_, complementaria) => {
    const entrada = entradaDelAsueto({
      ...deLaSemanaAnterior,
      complementaria,
      comisiones: [pagada(SEMANA, 50_000)],
      aprobados: [SEMANA],
    });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(15_000);
  });

  it('sin aprobar la del asueto, lo deja para ella', () => {
    const recibo = reciboCon(entradaDelAsueto(deLaSemanaAnterior));

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(0);
  });

  it('la comisión de todo el mes en la complementaria de la primera quincena paga el asueto de la segunda', () => {
    const caso = {
      periodo: PRIMERA,
      periodicidad: 'quincenal',
      condicion: SOLO_COMISION,
      complementaria: true,
      novedades: [comisionDel(comisionDe('2027-06-15', '3000.00'), JUNIO)],
    } as const;

    const aprobada = reciboCon(entradaDelAsueto({ ...caso, novedades: [...caso.novedades], aprobados: [SEGUNDA] }));
    const abierta = reciboCon(entradaDelAsueto({ ...caso, novedades: [...caso.novedades] }));

    // 26 laborables de junio menos el asueto: 25 días.
    expect(montoDe(aprobada, 'ASUETO_COMIS')).toBe(12_000);
    expect(codigosDeAviso(aprobada)).not.toContain('comision_asueto_mes_abierto');
    expect(montoDe(abierta, 'ASUETO_COMIS')).toBe(0);
  });
});
