/** El ajuste de fin de mes de lo entregado sin factura y lo que le pasa al certificar (contador, C7). */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ajustada,
  armarEscenarioDeCertificacion,
  certificada,
  facturaDelLibro,
  pendiente,
  recibo,
} from '../../../pruebas/escenario-de-certificacion.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeCertificacion>>;

beforeEach(async () => {
  e = await armarEscenarioDeCertificacion();
});

const JUNIO = '2026-06-02';
const facturadaEnJunio = () => [
  certificada(JUNIO),
  facturaDelLibro(JUNIO),
  recibo(112_000, { fechaContable: JUNIO, aplicaciones: [{ cargoId: 'cargo', montoCentavos: 112_000, fecha: JUNIO }] }),
];
const MAYO_AJUSTADO = { caja_de_ventas: 112_000, ingresos_por_ventas: -100_000, iva_pendiente_de_documentar: -12_000 };
const JUNIO_DOCUMENTADO = { iva_pendiente_de_documentar: 12_000, iva_debito_fiscal: -12_000 };

describe('lo entregado sin factura al terminar el mes', () => {
  it('es ingreso del mes y su IVA queda pendiente de documentar', async () => {
    await e.avisar(pendiente(), ajustada());

    expect(e.saldos()).toEqual(MAYO_AJUSTADO);
  });

  it('J1: facturada el mes siguiente, el ingreso no se repite y el IVA pasa al débito', async () => {
    await e.avisar(pendiente(), ajustada());
    await e.avisar(...facturadaEnJunio());

    expect(e.saldos('2026-05')).toEqual(MAYO_AJUSTADO);
    expect(e.saldos('2026-06')).toEqual(JUNIO_DOCUMENTADO);
  });

  it('J4: confirmado después de certificar, el ajuste y su reversa entran juntos', async () => {
    await e.avisar(pendiente());
    await e.avisar(...facturadaEnJunio());
    await e.avisar(ajustada(JUNIO));

    expect(e.saldos('2026-05')).toEqual(MAYO_AJUSTADO);
    expect(e.saldos('2026-06')).toEqual(JUNIO_DOCUMENTADO);
  });

  it('J2: certificada con fecha del mes de la entrega, el ajuste se deshace y queda solo la factura', async () => {
    await e.avisar(pendiente(), ajustada());
    await e.avisar(certificada(), facturaDelLibro(), recibo());

    expect(e.saldos()).toEqual({ caja_de_ventas: 112_000, ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 });
  });
});
