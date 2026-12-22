import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo } from '../entrada.js';
import { comun, datosDe, deId, delSistema, deuda, reciboCon } from './descuentos-de-finiquito.soporte.js';
import { descontandoLoAnterior, sinSaldosQueSiguen } from './descuentos-ya-tomados.js';

/** PL-8f, octava revisión: dos relaciones de la misma persona en un finiquito comparten el saldo de sus descuentos. */
function dosRecibos(descuentos: DescuentoDeCalculo[], montos: { primero: number; fines?: [string, string] }) {
  const [primera, segunda] = montos.fines ?? ['2026-01-31', '2026-02-28'];
  const uno = reciboCon(
    [delSistema('vacaciones_compensadas', montos.primero)],
    datosDe(descuentos, { fechaDeFin: primera }),
  );
  const datos = descontandoLoAnterior(datosDe(descuentos, { fechaDeFin: segunda }), [
    { fechaDeFin: primera, lineas: uno.lineas },
  ]);
  const dos = reciboCon([delSistema('vacaciones_compensadas', 200_000)], datos);
  return (id: string) => [deId(uno, id)?.monto ?? 0, deId(dos, id)?.monto ?? 0];
}

const embargo = (cambios: Partial<DescuentoDeCalculo>) => comun('e', cambios);

describe('un solo saldo para los recibos de la persona', () => {
  it('un anticipo que cabe en el primero no se cobra otra vez; lo que no cabe pasa al segundo', () => {
    const anticipo = deuda('d', 'anticipo', 50_000);

    expect(dosRecibos([anticipo], { primero: 100_000 })('d')).toEqual([50_000, 0]);
    expect(dosRecibos([anticipo], { primero: 30_000 })('d')).toEqual([30_000, 20_000]);
  });

  it('el saldo de un embargo se reparte entre los dos', () => {
    expect(dosRecibos([embargo({ saldo: 50_000 })], { primero: 100_000 })('e')).toEqual([35_000, 15_000]);
  });

  it('el monto ordenado se retiene una sola vez por persona', () => {
    const ordenado = embargo({ enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 40_000 });

    expect(dosRecibos([ordenado], { primero: 100_000 })('e')).toEqual([35_000, 5_000]);
  });

  it('con lo que falta del mes, la cuota se comparte en el mismo mes y no entre meses distintos', () => {
    const mensual = embargo({ forma: 'monto_mensual', cuota: 40_000, enLaLiquidacion: 'lo_que_falta_del_mes' });
    const enElMismoMes = dosRecibos([mensual], { primero: 100_000, fines: ['2026-02-10', '2026-02-28'] });

    expect(enElMismoMes('e')).toEqual([35_000, 5_000]);
    expect(dosRecibos([mensual], { primero: 100_000 })('e')).toEqual([35_000, 40_000]);
  });

  it('con las demás medidas el mes no influye', () => {
    const fines: [string, string] = ['2026-02-10', '2026-02-28'];
    const alLimite = embargo({ forma: 'monto_mensual', cuota: 10_000 });
    const ordenado = embargo({ ...alLimite, enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 100_000 });

    expect(dosRecibos([alLimite], { primero: 100_000, fines })('e')).toEqual([35_000, 70_000]);
    expect(dosRecibos([ordenado], { primero: 100_000, fines })('e')).toEqual([35_000, 65_000]);
  });

  it('el aviso de saldo sin cubrir sale solo en el último recibo que mide el descuento', () => {
    const aviso = { codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'd' };
    const posteriores = [datosDe([deuda('d', 'anticipo', 100)])];

    expect(sinSaldosQueSiguen([aviso], posteriores)).toEqual([]);
    expect(sinSaldosQueSiguen([aviso], [])).toEqual([aviso]);
    expect(sinSaldosQueSiguen([aviso], [datosDe([])])).toEqual([aviso]);
  });
});
