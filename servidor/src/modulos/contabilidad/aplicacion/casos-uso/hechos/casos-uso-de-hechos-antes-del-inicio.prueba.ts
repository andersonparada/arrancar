import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
});

const registrado = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(cambios), 2);

describe('lo anterior al inicio que se registra después', () => {
  it('un documento anterior al inicio registrado con la apertura ya armada va a la fecha de inicio (§3.6)', async () => {
    (await e.inicios.obtener())!.marcarIniciada({ en: new Date('2000-01-01'), por: 'u', modulos: [] });
    const evento = registrado({ fechaEmision: '2025-12-31', fechaDeEfecto: '2025-12-31' });

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'contabilizado', fechaDelHecho: '2025-12-31' });
    expect(e.partidasAutomaticas()[0]!.instantanea()).toMatchObject({
      fecha: '2026-01-01',
      fechaDelHecho: '2026-01-01',
    });
  });
});
