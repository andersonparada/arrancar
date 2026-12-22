import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';
import { CUOTAS, codigos, datosDe, deId, delSistema, deuda, reciboCon } from './descuentos-de-finiquito.soporte.js';
import { recalcularCuotasDeFiniquito } from './cuotas-de-finiquito.js';

const SIN_AUTORIZACION = {
  saldoDeAnticipos: 'descontar',
  anticipoContraAguinaldoYBono14: false,
  limiteDeVoluntariosPct: null,
} as const;

const SALARIAL = delSistema('vacaciones_compensadas', 100_000);

const anticipoAjustado = (monto: number) =>
  lineaDe(conceptoDe('anticipo'), { monto, origen: 'ajuste_manual', descuentoProgramadoId: 'a1' });

const saldosSinCubrir = (avisos: { codigo: string }[]) =>
  avisos.filter((a) => a.codigo === 'saldo_de_deuda_sin_cubrir');

describe('finiquito: el saldo que sigue vigente de una línea ajustada a mano (CT art. 99)', () => {
  const datos = datosDe([deuda('a1', 'anticipo', 800_000)], { politica: SIN_AUTORIZACION });

  it('saldo Q8,000, ajuste a Q5,000 reducido a Q1,000: el saldo vigente son Q7,000 y se avisa la reducción', () => {
    const recibo = reciboCon([SALARIAL, anticipoAjustado(500_000)], datos);

    expect(deId(recibo, 'a1')).toMatchObject({
      monto: 100_000,
      montoAjustado: 500_000,
      pendienteNoDescontado: 700_000,
    });
    expect(recibo.avisos).toContainEqual(
      expect.objectContaining({ codigo: 'ajuste_reducido_al_limite_legal', detalle: 'a1', clase: 'anticipo' }),
    );
    expect(saldosSinCubrir(recibo.avisos)).toContainEqual(
      expect.objectContaining({ detalle: 'a1', causa: 'sin_disponible' }),
    );
  });

  it('el saldo vigente más lo aplicado siempre es el saldo del descuento al corte (cuadra con `descuentos_programados`)', () => {
    const recibo = reciboCon([SALARIAL, anticipoAjustado(500_000)], datos);
    const linea = deId(recibo, 'a1')!;

    expect(linea.monto + linea.pendienteNoDescontado).toBe(800_000);
  });

  it('un voluntario por cuota sin monto total: lo pendiente es lo pedido menos lo aplicado', () => {
    const sinTotal = lineaDe(conceptoDe('prestamo_de_tercero'), {
      monto: 90_000,
      origen: 'ajuste_manual',
      descuentoProgramadoId: 'v1',
    });
    const voluntario = { ...deuda('v1', 'prestamo_de_tercero', 0), saldo: null };
    const salario = delSistema('vacaciones_compensadas', 142_858);

    const recibo = reciboCon([salario, sinTotal], datosDe([voluntario]));

    expect(deId(recibo, 'v1')).toMatchObject({ monto: 50_000, pendienteNoDescontado: 40_000 });
  });
});

describe('finiquito: recalcular antes de aprobar conserva lo ajustado, el saldo y los avisos (H1)', () => {
  const datos = datosDe([deuda('a1', 'anticipo', 800_000), deuda('p1', 'prestamo_de_tercero', 400_000)], {
    politica: SIN_AUTORIZACION,
  });
  const prestamoAjustado = lineaDe(conceptoDe('prestamo_de_tercero'), {
    monto: 30_000,
    origen: 'ajuste_manual',
    descuentoProgramadoId: 'p1',
  });
  const recalcular = (lineas: LineaCalculada[]) =>
    recalcularCuotasDeFiniquito({ ...CUOTAS, descuentos: datos }, lineas);

  it('un segundo recálculo no borra la reducción ni los avisos, y el saldo sigue siendo saldo menos aplicado', () => {
    const primero = reciboCon([SALARIAL, anticipoAjustado(500_000), prestamoAjustado], datos);
    const segundo = recalcular(primero.lineas);

    expect(deId({ ...primero, lineas: segundo.lineas }, 'a1')).toMatchObject({
      monto: 100_000,
      montoAjustado: 500_000,
      pendienteNoDescontado: 700_000,
    });
    expect(segundo.avisosDeEmbargos.map(({ codigo }) => codigo)).toContain('ajuste_reducido_al_limite_legal');
    expect(saldosSinCubrir(segundo.avisosDeEmbargos).length).toBe(saldosSinCubrir(primero.avisos).length);
    expect(codigos(primero)).toContain('ajuste_reducido_al_limite_legal');
  });

  it('si después hay más disponible, la línea recupera hasta lo ajustado y nunca más', () => {
    const primero = reciboCon([SALARIAL, anticipoAjustado(500_000)], datos);
    const conMasSalario = primero.lineas.map((linea) =>
      linea === primero.lineas[0] ? delSistema('vacaciones_compensadas', 900_000) : linea,
    );

    const segundo = recalcular(conMasSalario);

    const linea = segundo.lineas.find((l) => l.descuentoProgramadoId === 'a1')!;
    expect(linea).toMatchObject({ monto: 500_000, pendienteNoDescontado: 300_000 });
    expect(segundo.avisosDeEmbargos).toContainEqual(
      expect.objectContaining({ codigo: 'saldo_de_deuda_sin_cubrir', causa: 'ajustado_por_la_empresa' }),
    );
    expect(segundo.avisosDeEmbargos.map(({ codigo }) => codigo)).not.toContain('ajuste_reducido_al_limite_legal');
  });
});
