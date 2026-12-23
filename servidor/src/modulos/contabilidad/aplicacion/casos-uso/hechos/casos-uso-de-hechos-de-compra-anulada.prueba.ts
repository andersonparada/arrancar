import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeInventarios,
  compra,
  COMPRA,
  marca,
  NOTA,
  notaDeCredito,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
});

const IVA = 12_000;
const CASOS = [
  { documento: 'compra', documentoId: COMPRA, esNotaDeCredito: false },
  { documento: 'nota de crédito', documentoId: NOTA, esNotaDeCredito: true },
];

describe.each(CASOS)('anular una $documento con hechos sin contabilizar suma cero en cada cuenta', (caso) => {
  const alta = (enPuente: boolean) => {
    const linea = { enPuente, ivaNoAcreditable: IVA };
    return caso.esNotaDeCredito ? notaDeCredito(linea) : compra([linea]);
  };
  const cambio = (haciaElPuente: boolean) =>
    marca(haciaElPuente, '2026-04-01', {
      documentoId: caso.documentoId,
      esNotaDeCredito: caso.esNotaDeCredito,
      costoCentavos: 112_000,
      ivaNoAcreditableCentavos: IVA,
    });
  const anulacion = () =>
    eventoRegistrado(
      'libro-de-compras.documento_anulado',
      { documentoId: caso.documentoId, fecha: '2026-04-05', causa: 'error_de_captura', periodoDeclarado: false },
      2,
    );

  it.each([
    ['hacia el puente', false],
    ['desde el puente', true],
  ])('compra contabilizada y marca con error (%s): la marca queda sin partida', async (_, enPuente) => {
    const reponer = e.desenlazar('puente_compras_de_inventario');
    const original = alta(false);
    const deLaMarca = cambio(!enPuente);
    await e.avisar(original);
    await e.avisar(deLaMarca);
    expect(e.hechos.de(deLaMarca.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });

    await e.avisar(anulacion());
    reponer();
    await e.reprocesar();

    expect(e.hechos.de(deLaMarca.id)).toMatchObject({
      estado: 'sin_partida',
      errorDetalle: 'La compra ya está anulada.',
    });
    expect(e.conSaldo()).toEqual({});
  });

  const esperaYDeshace = async (marcas: boolean[]) => {
    const reponer = e.desenlazar('proveedores');
    await e.avisar(alta(true));
    for (const haciaElPuente of marcas) await e.avisar(cambio(haciaElPuente));
    const conLaMarca = e.conSaldo();
    const baja = anulacion();

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'alta_por_contabilizar' });
    expect(e.conSaldo()).toEqual(conLaMarca);
    reponer();
    await e.reprocesar();
    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'contabilizado' });
    expect(e.conSaldo()).toEqual({});
  };

  it('compra con error y marca contabilizada: la anulación espera al alta y deshace las dos', async () => {
    await esperaYDeshace([false]);
  });

  it('compra con error y marca quitada y devuelta: igual', async () => {
    await esperaYDeshace([false, true]);
  });

  it('las dos con error: se asienta la compra, la marca queda sin partida y la anulación deshace', async () => {
    const reponer = e.desenlazar('puente_compras_de_inventario');
    const deLaMarca = cambio(false);
    await e.avisar(alta(true));
    await e.avisar(deLaMarca);
    await e.avisar(anulacion());

    reponer();
    await e.reprocesar();

    expect(e.hechos.de(deLaMarca.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.conSaldo()).toEqual({});
  });
});

describe('compra que recogió la apertura', () => {
  const vieja = () => compra([{ enPuente: false }], { fechaEmision: '2025-12-01', fechaDeEfecto: '2025-12-01' });

  it('anulada con la marca con error, la marca queda sin partida', async () => {
    const reponer = e.desenlazar('puente_compras_de_inventario');
    const deLaMarca = marca(true, '2026-04-01');
    await e.avisar(vieja());
    await e.avisar(deLaMarca);
    await e.avisar(
      eventoRegistrado(
        'libro-de-compras.documento_anulado',
        { documentoId: COMPRA, fecha: '2026-04-05', causa: 'error_de_captura', periodoDeclarado: false },
        2,
      ),
    );

    reponer();
    await e.reprocesar();

    expect(e.hechos.de(deLaMarca.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.conSaldo()).toEqual({});
  });

  it('viva, su marca hacia el puente va a la apertura por regularizar', async () => {
    await e.avisar(vieja());
    await e.avisar(marca(true, '2026-04-01'));

    expect(e.saldo('puente_compras_de_inventario')).toBe(100_000);
    expect(e.saldo('apertura_por_regularizar')).toBe(-100_000);
  });
});
