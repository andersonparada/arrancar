import { describe, expect, it } from 'vitest';
import { ajustarLinea, type LineaGuardada } from '../../ajuste-de-linea.js';
import { AjusteSobreElSaldo } from '../../errores-de-planilla.js';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';
import { CUOTAS, datosDe, deId, delSistema, deuda, reciboCon } from './descuentos-de-finiquito.soporte.js';
import { recalcularCuotasDeFiniquito } from './cuotas-de-finiquito.js';

/** PL-8f, séptima revisión: un ajuste a mano nunca retiene más que el saldo del descuento (CT arts. 99 y 100). */
const MOTIVO = 'Prueba del tope del saldo en el finiquito';

const anticipoAjustado = (monto: number) =>
  lineaDe(conceptoDe('anticipo'), { monto, origen: 'ajuste_manual', descuentoProgramadoId: 'a1' });

const guardadas = (lineas: LineaCalculada[]): LineaGuardada[] =>
  lineas.map((linea, i) => ({ ...linea, id: `l${i}`, motivoDeAjuste: null }));

describe('finiquito: lo ajustado a mano no pasa del saldo del descuento', () => {
  const datos = datosDe([deuda('a1', 'anticipo', 800_000)]);
  const salario = delSistema('vacaciones_compensadas', 2_000_000);

  it('saldo Q8,000 y ajuste a Q9,000: descuenta Q8,000, deja Q0 pendiente y avisa; el saldo nunca queda negativo', () => {
    const recibo = reciboCon([salario, anticipoAjustado(900_000)], datos);

    expect(deId(recibo, 'a1')).toMatchObject({ monto: 800_000, montoAjustado: 900_000, pendienteNoDescontado: 0 });
    expect(recibo.avisos).toContainEqual(
      expect.objectContaining({
        codigo: 'ajuste_reducido_al_limite_legal',
        clase: 'anticipo',
        causa: 'saldo_del_descuento',
      }),
    );
    expect(recibo.avisos.map(({ codigo }) => codigo)).not.toContain('saldo_de_deuda_sin_cubrir');
  });

  it('un recálculo siguiente conserva lo escrito y sigue limitándolo al saldo', () => {
    const primero = reciboCon([salario, anticipoAjustado(900_000)], datos);
    const segundo = recalcularCuotasDeFiniquito({ ...CUOTAS, descuentos: datos }, primero.lineas);

    expect(segundo.lineas.find((l) => l.descuentoProgramadoId === 'a1')).toMatchObject({
      monto: 800_000,
      montoAjustado: 900_000,
      pendienteNoDescontado: 0,
    });
  });

  it('con `conservar`, un ajuste que se recortó al saldo no dice que se conserva nada', () => {
    const conservando = {
      ...datos,
      politica: { ...datos.politica, saldoDeAnticipos: 'conservar' as const },
    };

    const recibo = reciboCon([salario, anticipoAjustado(900_000)], conservando);

    expect(recibo.avisos).toContainEqual(
      expect.objectContaining({ codigo: 'ajuste_reducido_al_limite_legal', causa: 'saldo_del_descuento' }),
    );
  });

  it('ajustarLinea rechaza un ajuste mayor que el saldo, con el saldo en el mensaje', () => {
    const recibo = reciboCon([salario], datos);
    const lineas = guardadas(recibo.lineas);
    const anticipo = lineas.find((l) => l.descuentoProgramadoId === 'a1')!;
    const recalcular = (nuevas: readonly LineaGuardada[]) =>
      recalcularCuotasDeFiniquito({ ...CUOTAS, descuentos: datos }, nuevas);

    const ajustar = () => ajustarLinea(lineas, { lineaId: anticipo.id, monto: 900_000, motivo: MOTIVO }, recalcular);

    expect(ajustar).toThrow(AjusteSobreElSaldo);
    expect(ajustar).toThrow(/supera el saldo del descuento \(Q8,000\.00\)/);
  });

  it('ajustarLinea acepta un ajuste mayor que lo disponible y lo reduce con aviso (no es un neto negativo)', () => {
    const escaso = delSistema('vacaciones_compensadas', 100_000);
    const recibo = reciboCon([escaso], datos);
    const lineas = guardadas(recibo.lineas);
    const anticipo = lineas.find((l) => l.descuentoProgramadoId === 'a1')!;
    const recalcular = (nuevas: readonly LineaGuardada[]) =>
      recalcularCuotasDeFiniquito({ ...CUOTAS, descuentos: datos }, nuevas);

    const ajuste = ajustarLinea(lineas, { lineaId: anticipo.id, monto: 500_000, motivo: MOTIVO }, recalcular);

    expect(ajuste.ajustada).toMatchObject({ monto: 100_000, montoAjustado: 500_000, pendienteNoDescontado: 700_000 });
    expect(ajuste.avisosDeEmbargos?.map(({ codigo }) => codigo)).toContain('ajuste_reducido_al_limite_legal');
  });
});
