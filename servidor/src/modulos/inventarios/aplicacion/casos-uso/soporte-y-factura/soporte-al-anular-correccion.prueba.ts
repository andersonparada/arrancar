import { beforeEach, describe, expect, it } from 'vitest';
import { avisoAlAnularCorreccionAntigua } from '../../../dominio/avisos-de-soporte.js';
import { EscenarioDeSoporteYFactura } from '../../../pruebas/escenario-de-soporte-y-factura.js';

let e: EscenarioDeSoporteYFactura;

beforeEach(() => {
  e = new EscenarioDeSoporteYFactura();
});

/** 10 unidades a Q2.00 que faltaron sin soporte, un error de registro por 4 y, después, el soporte completado. */
async function completadoTrasElError(fechas: { faltante: string; error: string; completar?: boolean }) {
  await e.entran(`${fechas.faltante.slice(0, 4)}-06-01`);
  const faltante = await e.faltantes({ soporte: false, fecha: fechas.faltante });
  const errorId = await e.corregirFaltante(faltante, '4', fechas.error);
  if (fechas.completar ?? true) await e.completarSoporte(faltante.ajusteId, faltante.lineaId);
  e.publicador.publicados.length = 0;
  return { faltante, errorId };
}

const deSoporte = () => e.eventos().filter(({ nombre }) => nombre.includes('soporte_de_faltante'));

describe('anular un error de registro cuando el soporte del faltante cambió', () => {
  it('aprobado sin soporte y completado después: pasa lo anulado a la cuenta con soporte', async () => {
    const { errorId } = await completadoTrasElError({ faltante: '2026-08-10', error: '2026-09-05' });

    await e.anularAjuste(errorId);

    expect(deSoporte()).toMatchObject([
      { nombre: 'inventarios.soporte_de_faltante_completado', costoCentavos: 800, ajusteDeCorreccionId: errorId },
    ]);
  });

  it('lee el costo del movimiento ya con el candado del artículo: cuenta un recálculo que terminó antes', async () => {
    const { errorId } = await completadoTrasElError({ faltante: '2026-08-10', error: '2026-09-05' });
    const lineaId = e.ajustes.guardados.get(errorId)!.lineas[0]!.id;
    const movimiento = e.kardex.movimientos.find(({ id }) => id === e.movimientoDe(lineaId))!;
    const bloquear = e.kardex.bloquear.bind(e.kardex);
    // Otro recálculo tenía el candado: cuando se concede, el costo ya es el nuevo.
    e.kardex.bloquear = async (articulos) => {
      await bloquear(articulos);
      Object.assign(movimiento, { costoTotal: 1_200n });
    };

    await e.anularAjuste(errorId);

    expect(deSoporte()).toMatchObject([{ costoCentavos: 1200 }]);
  });

  it('si el soporte no cambió no hay evento', async () => {
    const fechas = { faltante: '2026-08-10', error: '2026-09-05', completar: false };
    const { errorId } = await completadoTrasElError(fechas);

    await e.anularAjuste(errorId);

    expect(deSoporte()).toEqual([]);
  });

  it('un error de otro año que el faltante no mueve nada', async () => {
    const { errorId } = await completadoTrasElError({ faltante: '2025-08-10', error: '2026-02-05' });

    await e.anularAjuste(errorId);

    expect(deSoporte()).toEqual([]);
  });

  it('faltante y error de un año anterior: publica el evento y avisa con el monto', async () => {
    const { errorId } = await completadoTrasElError({ faltante: '2025-08-10', error: '2025-09-05' });

    const anulado = await e.anularAjuste(errorId);

    expect(deSoporte()).toHaveLength(1);
    expect(anulado.avisos).toContain(avisoAlAnularCorreccionAntigua(800n));
  });
});
