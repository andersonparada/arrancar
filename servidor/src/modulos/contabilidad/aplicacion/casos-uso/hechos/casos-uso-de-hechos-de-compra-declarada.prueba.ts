/** CT-ORI-s: anular por error de captura una compra que ya se declaró, con su mes contable abierto. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeHechos>>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  await e.avisar(eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura({}), 2));
});

const anulado = (periodoDeclarado: boolean) =>
  eventoRegistrado(
    'libro-de-compras.documento_anulado',
    {
      documentoId: 'doc-1',
      empresaId: 'e',
      destino: 'cuentas-por-pagar',
      fecha: '2026-04-05',
      causa: 'error_de_captura',
      periodoDeclarado,
    },
    2,
  );

describe('compra declarada y anulada por error de captura', () => {
  it('se reversa y el IVA va a rectificar', async () => {
    e.enlaces.enlazar('iva_por_rectificar', e.cuentasDeHechos.rectificar.id);

    await e.avisar(anulado(true));

    const [original, reversa] = e.partidasAutomaticas();
    expect(original!.estado).toBe('contabilizada');
    expect(reversa!.instantanea()).toMatchObject({ fecha: '2026-04-05', reversaDeId: original!.id });
    expect(reversa!.lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe, haber])).toEqual([
      [e.cuentasDeHechos.gasto.id, 0, 100_000],
      [e.cuentasDeHechos.rectificar.id, 0, 12_000],
      [e.cuentasDeHechos.proveedores.id, 112_000, 0],
    ]);
  });

  it('sin declarar, la partida se anula', async () => {
    await e.avisar(anulado(false));

    expect(e.partidasAutomaticas().map((partida) => partida.estado)).toEqual(['anulada']);
  });

  it('sin el enlace de IVA por rectificar queda con error y al reprocesar se reversa', async () => {
    const evento = anulado(true);
    e.pendientesDelRegistro(evento);

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });

    e.enlaces.enlazar('iva_por_rectificar', e.cuentasDeHechos.rectificar.id);
    await e.reprocesar();

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'contabilizado' });
    expect(e.partidasAutomaticas()).toHaveLength(2);
  });
});
