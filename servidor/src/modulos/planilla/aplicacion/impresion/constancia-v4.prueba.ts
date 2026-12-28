import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import { computoDePrueba, lineaDeVacaciones } from '../../pruebas/constancia-de-prueba.soporte.js';
import { armarConstancia } from './constancia-de-liquidacion.js';

const DATOS = { fechaDeFin: '2026-12-27', ordinaria: null, planillas: [] };

const armar = (computos = [computoDePrueba()], lineas = [lineaDeVacaciones()]) =>
  armarConstancia(reciboDePrueba({ lineas }), { ...DATOS, computos });

describe('la versión 4 de la constancia: lo que entiende quien firma (QA-10)', () => {
  it('las vacaciones dicen los días que se pagan, no una multiplicación que no da', () => {
    const { ingresos, notas } = armar();

    expect(ingresos[0]).toMatchObject({ detalle: '7.04 días', monto: '254.94' });
    expect(notas[0]).toContain('le tocan 12.04 días de vacaciones');
    expect(notas[0]).toContain('Se le pagan 7.04 días a Q 36.21 por día, según el promedio de lo que ganó');
    expect(notas[0]).toContain('(el valor por día se muestra redondeado al centavo)');
  });

  it('si los días por el valor del día dan el monto, se escribe la cuenta', () => {
    const exacto = computoDePrueba({ diasPagados: '7.00', salarioUsado: '100.00', calculado: '700.00' });
    const { ingresos, notas } = armar([exacto], [lineaDeVacaciones({ monto: '700.00' })]);

    expect(ingresos[0]?.detalle).toBe('7 días × 100.00');
    expect(notas[0]).not.toContain('redondeado');
  });

  it('el aguinaldo dice sus días y ninguna línea ajena multiplica si no da el monto', () => {
    const aguinaldo = computoDePrueba({
      prestacion: 'aguinaldo',
      periodoDePrestacion: '2026-12-01',
      diasComputados: '27.00',
    });
    const lineas = [
      lineaDePrueba({ naturaleza: 'aguinaldo', periodoDePrestacion: '2026-12-01', monto: '324.00' }),
      lineaDePrueba({ id: 'otra', cantidad: '27.00', valor: '324.0000', monto: '324.00' }),
    ];

    expect(armar([aguinaldo], lineas).ingresos.map(({ detalle }) => detalle)).toEqual(['27 días del período', '']);
  });

  it('no queda ninguna fecha al revés: todas son dd/mm/aaaa', () => {
    const texto = armar().notas.join(' ');

    expect(texto).toContain('del 10/03/2026 al 27/12/2026');
    expect(texto).toContain('hasta el 27/12/2026');
    expect(texto).not.toMatch(/\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4}/);
  });

  it('una línea ajustada dice lo que se paga, lo que daba el cálculo y el motivo', () => {
    const ajustada = lineaDeVacaciones({ monto: '300.00', motivoDeAjuste: 'Acuerdo por escrito' });
    const { ingresos, notas } = armar([computoDePrueba()], [ajustada]);

    expect(ingresos[0]?.detalle).toBe('');
    expect(notas[0]).toContain(
      'A pagar: Q 300.00 (la empresa lo ajustó; el cálculo daba Q 254.94. Motivo: Acuerdo por escrito).',
    );
  });

  it('un período que ya estaba cerrado sin nada pendiente lo dice en una frase', () => {
    const saldado = computoDePrueba({
      prestacion: 'bono_14',
      periodoDePrestacion: '2024-07-01',
      cerradoAlCorte: true,
      calculado: '0.00',
      monto: '0.00',
    });

    expect(armar([saldado], []).notas[0]).toBe(
      'Bono 14 del período que empezó el 01/07/2024: no queda nada pendiente, según el saldo inicial que la empresa declaró al 24/05/2026.',
    );
  });
});
