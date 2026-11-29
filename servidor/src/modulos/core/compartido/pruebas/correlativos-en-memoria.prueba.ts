import { describe, expect, it } from 'vitest';
import { CorrelativoNoPuedeBajar, NumeroDeCorrelativoFueraDeRango } from '../dominio/numero-de-correlativo.js';
import { CorrelativosEnMemoria } from './dobles-compartidos.js';

describe('correlativos en memoria', () => {
  it('entrega consecutivos empezando en 1', async () => {
    const correlativos = new CorrelativosEnMemoria();

    const numeros = [
      await correlativos.siguiente('bancos.notas_de_credito', '2026-01-10'),
      await correlativos.siguiente('bancos.notas_de_credito', '2026-01-11'),
      await correlativos.siguiente('bancos.notas_de_credito', '2026-01-12'),
    ];

    expect(numeros).toEqual([
      { numero: 1, anio: 0 },
      { numero: 2, anio: 0 },
      { numero: 3, anio: 0 },
    ]);
  });

  it('lleva un contador por clave', async () => {
    const correlativos = new CorrelativosEnMemoria();
    await correlativos.siguiente('bancos.notas_de_credito', '2026-01-10');

    const debito = await correlativos.siguiente('bancos.notas_de_debito', '2026-01-10');

    expect(debito.numero).toBe(1);
  });

  it('por omisión no se reinicia al cambiar el año', async () => {
    const correlativos = new CorrelativosEnMemoria();
    await correlativos.siguiente('bancos.transferencias', '2026-12-31');

    const del2027 = await correlativos.siguiente('bancos.transferencias', '2027-01-01');

    expect(del2027).toEqual({ numero: 2, anio: 0 });
  });

  it('con reinicio anual, cada año empieza en 1 y guarda su año', async () => {
    const correlativos = new CorrelativosEnMemoria(true);
    await correlativos.siguiente('bancos.transferencias', '2026-12-31');

    const del2027 = await correlativos.siguiente('bancos.transferencias', '2027-01-01');
    const otraDel2026 = await correlativos.siguiente('bancos.transferencias', '2026-06-01');

    expect(del2027).toEqual({ numero: 1, anio: 2027 });
    expect(otraDel2026).toEqual({ numero: 2, anio: 2026 });
  });

  it('proximo no consume y vale 1 si no hay fila', async () => {
    const correlativos = new CorrelativosEnMemoria();

    expect(await correlativos.proximo('ventas.facturas', '2026-01-10')).toEqual({ numero: 1, anio: 0 });
    await correlativos.siguiente('ventas.facturas', '2026-01-10');
    expect(await correlativos.proximo('ventas.facturas', '2026-01-10')).toEqual({ numero: 2, anio: 0 });
    expect(await correlativos.proximo('ventas.facturas', '2026-01-10')).toEqual({ numero: 2, anio: 0 });
  });

  it('fijarProximo hace que siguiente entregue ese número y solo sube', async () => {
    const correlativos = new CorrelativosEnMemoria();

    await correlativos.fijarProximo('ventas.facturas', '2026-01-10', 500);
    await correlativos.fijarProximo('ventas.facturas', '2026-01-10', 500);

    expect((await correlativos.siguiente('ventas.facturas', '2026-01-10')).numero).toBe(500);
    await expect(correlativos.fijarProximo('ventas.facturas', '2026-01-10', 10)).rejects.toThrow(
      CorrelativoNoPuedeBajar,
    );
  });

  it('fijarProximo exige un entero de 1 a 9 999 999', async () => {
    const correlativos = new CorrelativosEnMemoria();

    for (const invalido of [0, -1, 1.5, 10_000_000]) {
      await expect(correlativos.fijarProximo('ventas.facturas', '2026-01-10', invalido)).rejects.toThrow(
        NumeroDeCorrelativoFueraDeRango,
      );
    }
  });

  it('con reinicio anual, fijarProximo afecta solo el año de la fecha', async () => {
    const correlativos = new CorrelativosEnMemoria(true);

    await correlativos.fijarProximo('ventas.facturas', '2026-05-01', 300);

    expect(await correlativos.proximo('ventas.facturas', '2026-06-01')).toEqual({ numero: 300, anio: 2026 });
    expect(await correlativos.proximo('ventas.facturas', '2027-01-01')).toEqual({ numero: 1, anio: 2027 });
  });
});
