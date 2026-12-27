import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeInventarios,
  compra,
  COMPRA,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;
let faltantes: Awaited<ReturnType<typeof e.crearDetalle>>['id'];

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
  const resultados = { tipo: 'resultados', claseDeFlujo: 'operacion', naturaleza: 'deudora' } as const;
  const cuenta = await e.crearDetalle({ codigo: '2.6', nombre: 'Faltantes', ...resultados, rubro: 'otros_gastos' });
  faltantes = cuenta.id;
  e.enlaces.enlazar('faltantes_de_inventario', cuenta.id, 'sin_soporte');
});

const resto = (nombre: 'descartado' | 'devuelto', fecha: string, enPuente: boolean) =>
  eventoRegistrado(
    `inventarios.resto_de_compra_${nombre}`,
    {
      ...{ empresaId: 'e', descarteId: 'r1', causa: 'sin_soporte', montoCentavos: 20_000, fecha },
      ...{ documentoId: COMPRA, enPuente },
      lineas: [
        {
          ...{ documentoId: COMPRA, lineaId: 'l1', conceptoId: 'concepto-1', esNotaDeCredito: false, enPuente },
          ...{ ivaNoAcreditableCentavos: 0, documentoAfectadoId: null, emisionDeLaFacturaAfectada: null },
        },
      ],
    },
    1,
  );

const faltante = () =>
  e
    .partidasAutomaticas()
    .filter((partida) => partida.instantanea().estado === 'contabilizada')
    .flatMap((partida) => partida.lineas)
    .filter((linea) => linea.cuentaId === faltantes)
    .reduce((suma, linea) => suma + linea.debe - linea.haber, 0);

describe('el resto que no llegará (INV-5f), en el mayor', () => {
  it.each([
    { enPuente: true, puente: 80_000 },
    { enPuente: false, puente: 0 },
  ])('devuelto el mismo año deshace la partida (en el puente: $enPuente)', async ({ enPuente, puente }) => {
    await e.avisar(compra([{ enPuente }]));
    await e.avisar(resto('descartado', '2026-04-02', enPuente));

    expect([faltante(), e.saldo('puente_compras_de_inventario')]).toEqual([20_000, puente]);
    await e.avisar(resto('devuelto', '2026-04-03', enPuente));

    expect([faltante(), e.saldo('gasto_por_concepto') + e.saldo('puente_compras_de_inventario')]).toEqual([0, 100_000]);
  });

  it('devuelto el año siguiente, con el costo en el gasto: los dos lados van a ajustes y el gasto del año no sube', async () => {
    await e.avisar(compra([{ enPuente: false }]));
    await e.avisar(resto('descartado', '2026-04-02', false));

    await e.avisar(resto('devuelto', '2027-01-15', false));

    expect(e.saldo('gasto_por_concepto')).toBe(80_000);
    expect(faltante()).toBe(20_000);
    expect(e.saldo('ajustes_de_ejercicios_anteriores')).toBe(0);
  });
});
