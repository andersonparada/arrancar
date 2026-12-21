import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { codigos, datosDe, deId, delSistema, deuda, reciboCon } from './descuentos-de-finiquito.soporte.js';

/** Con el 35 % de la ley, la parte embargable de este salario es Q500. */
const SALARIO = delSistema('vacaciones_compensadas', 142_858);

/** Un préstamo de tercero cuya línea alguien fijó a mano. */
const ajustado = (id: string, monto: number) =>
  lineaDe(conceptoDe('prestamo_de_tercero'), { monto, origen: 'ajuste_manual', descuentoProgramadoId: id });

const prestamos = () => [deuda('pA', 'prestamo_de_tercero', 400_000), deuda('pB', 'prestamo_de_tercero', 400_000)];

describe('finiquito: una línea ajustada a mano de un descuento limitado gasta la capacidad común (CT arts. 96 y 99)', () => {
  it('con parte embargable de Q500, el préstamo A ajustado a Q300 deja Q200 al préstamo B, que avisa del resto', () => {
    const recibo = reciboCon([SALARIO, ajustado('pA', 30_000)], datosDe(prestamos()));

    expect(deId(recibo, 'pA')).toMatchObject({ monto: 30_000, pendienteNoDescontado: 0 });
    expect(deId(recibo, 'pB')).toMatchObject({ monto: 20_000, pendienteNoDescontado: 380_000 });
    expect(recibo.avisos.find(({ detalle }) => detalle === 'pB')).toMatchObject({
      codigo: 'saldo_de_deuda_sin_cubrir',
      causa: 'limite_legal',
    });
    expect(codigos(recibo)).not.toContain('ajuste_reducido_al_limite_legal');
  });

  it('A ajustado a Q700 se reduce a Q500, avisa y no deja nada a B', () => {
    const recibo = reciboCon([SALARIO, ajustado('pA', 70_000)], datosDe(prestamos()));

    expect(deId(recibo, 'pA')).toMatchObject({ monto: 50_000, pendienteNoDescontado: 20_000 });
    expect(deId(recibo, 'pB')).toMatchObject({ monto: 0 });
    expect(codigos(recibo)).toContain('ajuste_reducido_al_limite_legal');
    expect(recibo.avisos.filter(({ codigo }) => codigo === 'saldo_de_deuda_sin_cubrir')).toContainEqual(
      expect.objectContaining({ detalle: 'pA', causa: 'limite_legal' }),
    );
  });

  it('la línea ajustada toma antes que los préstamos calculados aunque sea de la clase de las últimas', () => {
    const datos = datosDe([deuda('d1', 'deuda_con_el_patrono', 400_000), ...prestamos().slice(0, 1)]);

    const recibo = reciboCon([SALARIO, ajustado('pA', 40_000)], datos);

    expect(deId(recibo, 'pA')?.monto).toBe(40_000);
    expect(deId(recibo, 'd1')?.monto).toBe(10_000);
  });

  it('un anticipo ajustado a mano sigue tomando de lo disponible, sin gastar la capacidad', () => {
    const anticipo = lineaDe(conceptoDe('anticipo'), {
      monto: 90_000,
      origen: 'ajuste_manual',
      descuentoProgramadoId: 'a1',
    });
    const datos = datosDe([deuda('a1', 'anticipo', 400_000), ...prestamos().slice(0, 1)]);

    const recibo = reciboCon([SALARIO, anticipo], datos);

    expect(deId(recibo, 'a1')?.monto).toBe(90_000);
    expect(deId(recibo, 'pA')?.monto).toBe(50_000);
  });
});
