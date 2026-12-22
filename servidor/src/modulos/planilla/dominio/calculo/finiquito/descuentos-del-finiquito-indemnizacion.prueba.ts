import { describe, expect, it } from 'vitest';
import { baseDelEmbargo } from '../base-de-embargo.js';
import type { DescuentoDeCalculo } from '../entrada.js';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada, ReciboCalculado } from '../salida.js';
import {
  codigos,
  comun,
  datosDe,
  deAlimentos,
  deId,
  deIndemnizacion,
  delSistema,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';

/** PL-8f, novena revisión: la indemnización solo responde por alimentos vigentes (CT arts. 82 a y 97). */
const SALARIAL = delSistema('vacaciones_compensadas', 100_000);
const INDEMNIZACION = deIndemnizacion(1_000_000);
const AVISO = 'indemnizacion_no_embargable';

const orden = (id: string, atrasados: string | null, cambios: Partial<DescuentoDeCalculo> = {}) =>
  deAlimentos(id, {
    fechaDeNotificacion: '2026-01-10',
    alimentosAtrasadosDesde: atrasados,
    alcanzaIndemnizacion: true,
    ...cambios,
  });

const deLaIndemnizacion = (recibo: ReciboCalculado, id: string): number =>
  deId(recibo, id)?.repartoPorFuente?.indemnizacion ?? 0;

const con = (descuentos: DescuentoDeCalculo[], lineas: LineaCalculada[] = [SALARIAL, INDEMNIZACION]) =>
  reciboCon(lineas, datosDe(descuentos));

describe('la indemnización y la antigüedad de los alimentos atrasados', () => {
  it.each([null, '2025-08-10', '2025-07-10'])(
    'con atrasos desde %s (dentro de los seis meses) llega al tope de alimentos',
    (atrasados) => {
      const recibo = con([orden('a1', atrasados)]);

      expect(deLaIndemnizacion(recibo, 'a1')).toBe(550_000);
      expect(codigos(recibo)).not.toContain(AVISO);
    },
  );

  it.each(['2025-07-09', '2025-06-10'])(
    'con atrasos desde %s no toma la indemnización, sigue el tope común en lo salarial y avisa',
    (atrasados) => {
      const recibo = con([orden('a1', atrasados)]);

      expect(deId(recibo, 'a1')?.monto).toBe(35_000);
      expect(deLaIndemnizacion(recibo, 'a1')).toBe(0);
      expect(recibo.avisos).toContainEqual(expect.objectContaining({ codigo: AVISO, detalle: 'a1' }));
    },
  );

  it('junto a una orden vigente, la antigua no suma la indemnización a su base ni al tope conjunto', () => {
    const recibo = con([orden('nueva', null), orden('vieja', '2025-06-10')]);

    expect(deLaIndemnizacion(recibo, 'nueva')).toBe(550_000);
    expect(deId(recibo, 'vieja')?.monto).toBe(0);
    expect(recibo.avisos.filter(({ codigo }) => codigo === AVISO).map(({ detalle }) => detalle)).toEqual(['vieja']);
  });

  it('con el salario mínimo y la lectura literal no toma nada, y avisa', () => {
    const datos = datosDe([orden('a1', '2025-06-10')], { noSuperaElMinimo: true });
    const recibo = reciboCon([SALARIAL, INDEMNIZACION], datos);

    expect(deId(recibo, 'a1')?.monto).toBe(0);
    expect(codigos(recibo)).toContain(AVISO);
  });

  it('con un monto ordenado tampoco, y el pendiente queda por el límite legal', () => {
    const recibo = con([
      orden('a1', '2025-06-10', { enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 500_000 }),
    ]);

    expect(deLaIndemnizacion(recibo, 'a1')).toBe(0);
    expect(deId(recibo, 'a1')).toMatchObject({ monto: 35_000, pendienteNoDescontado: 465_000 });
    expect(codigos(recibo)).toContain(AVISO);
  });

  it('fijada a mano tampoco sale de la indemnización: se anota como salarial y pasa el tope', () => {
    const fijada = lineaDe(conceptoDe('embargo_alimentos'), {
      monto: 300_000,
      origen: 'ajuste_manual',
      descuentoProgramadoId: 'a1',
    });
    const recibo = con([orden('a1', '2025-06-10')], [SALARIAL, INDEMNIZACION, fijada]);

    expect(deLaIndemnizacion(recibo, 'a1')).toBe(0);
    expect(codigos(recibo)).toEqual(expect.arrayContaining([AVISO, 'embargo_fijado_excede_limite']));
  });

  it('en la orden mixta en dos partes, la vigente la alcanza y la antigua no', () => {
    const recibo = con([
      orden('corriente', '2025-09-01', { enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 100_000 }),
      orden('antigua', '2025-01-01'),
    ]);

    expect(deLaIndemnizacion(recibo, 'corriente')).toBe(100_000);
    expect(deLaIndemnizacion(recibo, 'antigua')).toBe(0);
  });

  it('un embargo común nunca la toma', () => {
    const recibo = con([comun('c1')]);

    expect(deLaIndemnizacion(recibo, 'c1')).toBe(0);
    expect(codigos(recibo)).not.toContain(AVISO);
  });

  it('la base de la planilla ordinaria tampoco la suma con alimentos antiguos', () => {
    const margen = { lineas: [SALARIAL, INDEMNIZACION], retenido: 0 };

    expect(baseDelEmbargo(orden('a1', '2025-07-10'), margen)).toBe(1_100_000);
    expect(baseDelEmbargo(orden('a1', '2025-07-09'), margen)).toBe(100_000);
  });
});
