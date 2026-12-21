import { describe, expect, it } from 'vitest';
import {
  codigos,
  comun,
  datosDe,
  deAlimentos,
  deId,
  deIndemnizacion,
  delSistema,
  deuda,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';
import { disponibleDe } from './disponible-del-finiquito.js';
import { fuentesDelEmbargo, retenerEmbargosPorFuente, salarialTomado } from './retencion-de-embargos.js';

const SALARIAL = delSistema('vacaciones_compensadas', 100_000);
const INDEMNIZACION = deIndemnizacion(1_000_000);
const alimentosDeLaIndemnizacion = () => deAlimentos('a1', { alcanzaIndemnizacion: true });

describe('finiquito: cada embargo toma primero de lo que solo él alcanza (CT arts. 82 y 99)', () => {
  it('los alimentos que alcanzan la indemnización salen de ella y el anticipo se cobra completo del salario', () => {
    const datos = datosDe([alimentosDeLaIndemnizacion(), deuda('d1', 'anticipo', 100_000)]);
    const recibo = reciboCon([SALARIAL, INDEMNIZACION], datos);

    expect(deId(recibo, 'a1')?.monto).toBe(550_000);
    expect(deId(recibo, 'd1')).toMatchObject({ monto: 100_000, pendienteNoDescontado: 0 });
    expect(codigos(recibo)).not.toContain('saldo_de_deuda_sin_cubrir');
  });

  it('la deuda con el patrono toma solo la parte embargable de lo salarial, sin restarle lo que tomaron los alimentos de la indemnización', () => {
    const datos = datosDe([alimentosDeLaIndemnizacion(), deuda('d1', 'deuda_con_el_patrono', 100_000)]);
    const recibo = reciboCon([SALARIAL, INDEMNIZACION], datos);

    expect(deId(recibo, 'a1')?.monto).toBe(550_000);
    expect(deId(recibo, 'd1')).toMatchObject({ monto: 35_000, pendienteNoDescontado: 65_000 });
  });

  it('un embargo común, que solo alcanza lo salarial, sigue restando su parte de la capacidad de la deuda', () => {
    const datos = datosDe([comun('c1'), deuda('d1', 'deuda_con_el_patrono', 100_000)]);
    const recibo = reciboCon([SALARIAL], datos);

    expect(deId(recibo, 'c1')?.monto).toBe(35_000);
    expect(deId(recibo, 'd1')?.monto).toBe(0);
  });

  it('con más alimentos de los que cubre la indemnización, lo que falta sale de lo salarial', () => {
    const recibo = reciboCon([SALARIAL, deIndemnizacion(20_000)], datosDe([alimentosDeLaIndemnizacion()]));
    const disponible = disponibleDe([SALARIAL, deIndemnizacion(20_000)]);
    const [retuvo] = retenerEmbargosPorFuente(disponible, [{ descuento: alimentosDeLaIndemnizacion(), monto: 60_000 }]);

    expect(deId(recibo, 'a1')?.monto).toBe(60_000);
    expect(retuvo?.porFuente).toEqual({ salarial: 40_000, anual: 0, indemnizacion: 20_000 });
  });
});

describe('retención de embargos por fuente', () => {
  it('la orden fija el orden: indemnización, aguinaldo y Bono 14, y al final lo salarial', () => {
    const orden = (cambios: Record<string, boolean>) =>
      fuentesDelEmbargo({ alcanzaAguinaldoYBono14: false, alcanzaIndemnizacion: false, ...cambios });

    expect(orden({})).toEqual(['salarial']);
    expect(orden({ alcanzaIndemnizacion: true, alcanzaAguinaldoYBono14: true })).toEqual([
      'indemnizacion',
      'anual',
      'salarial',
    ]);
  });

  it('solo lo que tomó de lo salarial cuenta contra la capacidad de los voluntarios', () => {
    const disponible = { salarial: 100_000, anual: 0, indemnizacion: 1_000_000 };
    const retenidos = retenerEmbargosPorFuente(disponible, [
      { descuento: alimentosDeLaIndemnizacion(), monto: 550_000 },
    ]);

    expect(salarialTomado(retenidos)).toBe(0);
    expect(disponible).toEqual({ salarial: 100_000, anual: 0, indemnizacion: 450_000 });
  });
});
