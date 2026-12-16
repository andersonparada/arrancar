import { describe, expect, it } from 'vitest';
import { descuento } from './embargos.soporte.js';
import { entradaDeEjemplo, reciboDe } from './entrada-de-ejemplo.soporte.js';

/* Un anticipo o una deuda con el patrono sin monto total no se descuenta y el recibo avisa (§31.6 2). */

const deuda = (cambios: { id: string; saldo: number | null; clase?: 'anticipo' | 'deuda_con_el_patrono' }) =>
  descuento({ conceptoId: 'anticipo', clase: 'deuda_con_el_patrono', cuota: 20_000, ...cambios });

describe('deuda con el patrono sin monto total', () => {
  it('no se descuenta y el recibo avisa que falta completar el monto', () => {
    const recibo = reciboDe(entradaDeEjemplo({ descuentos: [deuda({ id: 'd1', saldo: null })] }));

    expect(recibo.lineas.find((l) => l.descuentoProgramadoId === 'd1')).toBeUndefined();
    expect(recibo.avisos.map((a) => a.codigo)).toContain('deuda_sin_monto_total');
  });

  it('lo mismo con un anticipo sin monto total', () => {
    const recibo = reciboDe(entradaDeEjemplo({ descuentos: [deuda({ id: 'a1', clase: 'anticipo', saldo: null })] }));

    expect(recibo.lineas.find((l) => l.descuentoProgramadoId === 'a1')).toBeUndefined();
    expect(recibo.avisos.map((a) => a.codigo)).toContain('deuda_sin_monto_total');
  });

  it('los demás descuentos de la persona siguen y con monto total no hay aviso', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({ descuentos: [deuda({ id: 'd1', saldo: null }), deuda({ id: 'd2', saldo: 100_000 })] }),
    );

    expect(recibo.lineas.find((l) => l.descuentoProgramadoId === 'd2')?.monto).toBe(20_000);
    const conTotal = reciboDe(entradaDeEjemplo({ descuentos: [deuda({ id: 'd2', saldo: 100_000 })] }));
    expect(conTotal.avisos.map((a) => a.codigo)).not.toContain('deuda_sin_monto_total');
  });
});
