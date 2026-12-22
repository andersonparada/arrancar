import { describe, expect, it } from 'vitest';
import { NATURALEZAS } from '../../naturalezas.js';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';
import { totalesDe } from '../totales.js';
import {
  codigos,
  datosDe,
  deAlimentos,
  deId,
  deIndemnizacion,
  delSistema,
  deuda,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';

const SALARIAL = delSistema('vacaciones_compensadas', 100_000);
const ANUAL = lineaDe(
  conceptoDe('vacaciones_compensadas', { naturaleza: 'aguinaldo', afectaciones: NATURALEZAS.aguinaldo.afectaciones }),
  { monto: 300_000, origen: 'sistema' },
);
const INDEMNIZACION = deIndemnizacion(1_000_000);

const anticipoAjustado = (monto: number) =>
  lineaDe(conceptoDe('anticipo'), { monto, origen: 'ajuste_manual', descuentoProgramadoId: 'a1' });

const conAutorizacion = {
  saldoDeAnticipos: 'descontar',
  anticipoContraAguinaldoYBono14: true,
  limiteDeVoluntariosPct: null,
} as const;
const sinAutorizacion = { ...conAutorizacion, anticipoContraAguinaldoYBono14: false } as const;
const intactas = (recibo: { lineas: LineaCalculada[] }, linea: LineaCalculada) =>
  recibo.lineas.find((l) => l.conceptoId === linea.conceptoId && l.tipo === 'ingreso' && l.monto === linea.monto);

describe('finiquito: el anticipo ajustado a mano tiene tope por fuente (CT arts. 12, 82, 99 y 100)', () => {
  it('sin autorización, Q8,000 se reducen a lo salarial; lo anual y la indemnización quedan intactos', () => {
    const datos = datosDe([deuda('a1', 'anticipo', 800_000)], { politica: sinAutorizacion });
    const recibo = reciboCon([SALARIAL, ANUAL, INDEMNIZACION, anticipoAjustado(800_000)], datos);

    expect(deId(recibo, 'a1')).toMatchObject({ monto: 100_000, pendienteNoDescontado: 700_000 });
    expect(codigos(recibo)).toContain('ajuste_reducido_al_limite_legal');
    expect(recibo.avisos).toContainEqual(
      expect.objectContaining({ codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'a1' }),
    );
    expect(intactas(recibo, ANUAL)).toBeDefined();
    expect(intactas(recibo, INDEMNIZACION)).toBeDefined();
    expect(totalesDe(recibo.lineas).neto).toBe(300_000 + 1_000_000);
  });

  it('con autorización toma de lo salarial y de lo anual, nunca de la indemnización', () => {
    const datos = datosDe([deuda('a1', 'anticipo', 800_000)], { politica: conAutorizacion });
    const recibo = reciboCon([SALARIAL, ANUAL, INDEMNIZACION, anticipoAjustado(800_000)], datos);

    expect(deId(recibo, 'a1')).toMatchObject({ monto: 400_000, pendienteNoDescontado: 400_000 });
    expect(totalesDe(recibo.lineas).neto).toBe(1_000_000);
  });

  it('por debajo de lo disponible se descuenta ese monto, el resto sigue vigente y no hay condonación', () => {
    const datos = datosDe([deuda('a1', 'anticipo', 800_000)], { politica: sinAutorizacion });
    const recibo = reciboCon([SALARIAL, ANUAL, INDEMNIZACION, anticipoAjustado(60_000)], datos);

    expect(deId(recibo, 'a1')).toMatchObject({ monto: 60_000, pendienteNoDescontado: 740_000 });
    expect(codigos(recibo)).not.toContain('ajuste_reducido_al_limite_legal');
    expect(recibo.avisos).toContainEqual(
      expect.objectContaining({ codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'a1', causa: 'ajustado_por_la_empresa' }),
    );
    expect(codigos(recibo).some((codigo) => codigo.includes('condon'))).toBe(false);
  });

  it('con un embargo de alimentos que alcanza la indemnización, solo el embargo la toca', () => {
    const datos = datosDe([deAlimentos('e1', { alcanzaIndemnizacion: true }), deuda('a1', 'anticipo', 800_000)], {
      politica: sinAutorizacion,
    });
    const recibo = reciboCon([SALARIAL, ANUAL, INDEMNIZACION, anticipoAjustado(800_000)], datos);

    expect(deId(recibo, 'a1')?.monto).toBeLessThanOrEqual(100_000);
    const alimentos = deId(recibo, 'e1')?.repartoPorFuente;
    const delAnticipo = deId(recibo, 'a1')?.repartoPorFuente ?? null;
    expect(alimentos).not.toBeNull();
    expect(delAnticipo?.indemnizacion ?? 0).toBe(0);
  });
});
