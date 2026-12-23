/**
 * Prueba de integración: una aplicación de cobro que se quitó y cuyo cobro se anuló después da de baja el saldo el día
 * en que se quitó, no el día en que se anuló el cobro (si no, el cobro contaría dos veces al reaplicarlo).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { AnulacionDeCobrosDrizzle } from './anulacion-de-cobros.drizzle.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { armarEscenario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { SaldosAlCorteDrizzle } from './saldos-al-corte.drizzle.js';

let e: Escenario;
let cargoId: string;

/** Un cobro de 100 aplicado el 1 de marzo, quitado el 5 y anulado después con el repositorio de anulación. */
beforeAll(async () => {
  e = await armarEscenario('saldosquitada');
  const [cargo] = await insertarDocumento(
    e,
    documentoDeCartera(e, { fechaEmision: '2026-03-01', total: '100.00', saldoAlInicio: '100.00' }),
  );
  cargoId = cargo!.id;
  const [cobro] = await insertarCobro(e, cobroDeCartera(e, { fecha: '2026-03-01', monto: '100.00' }));
  await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    await tx.insert(aplicacionesDeCobros).values({
      empresaId: e.empresaId,
      clienteId: e.clienteId,
      cobroId: cobro!.id,
      cargoId,
      monto: '100.00',
      fecha: '2026-03-01',
      vigente: false,
      actualizadoEn: new Date('2026-03-05T18:00:00Z'),
    });
  });
  await enTransaccionSegura(contextoDe(e, e.usuarioA), () =>
    new AnulacionDeCobrosDrizzle().anular(cobro!.id, {
      fecha: '2026-04-20',
      anuladoPor: e.usuarioA,
      motivo: 'Prueba',
      autorizacionId: null,
    }),
  );
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const saldoAl = (corte: string) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = await new SaldosAlCorteDrizzle().documentosDelCliente(e.clienteId, corte);
    return documentos.find(({ documento }) => documento.id === cargoId)?.saldoCentavos;
  });

describe('aplicación quitada y cobro anulado después', () => {
  it.each([
    { corte: '2026-03-03', esperado: '0.00' },
    { corte: '2026-03-10', esperado: '100.00' },
    { corte: '2026-04-25', esperado: '100.00' },
  ])('al $corte el cargo debe $esperado', async ({ corte, esperado }) => {
    expect(await saldoAl(corte)).toBe(aCentavos(esperado));
  });
});
