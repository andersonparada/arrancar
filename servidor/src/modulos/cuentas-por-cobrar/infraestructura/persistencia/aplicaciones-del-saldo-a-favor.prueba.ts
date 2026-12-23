/**
 * Prueba de integración contra PostgreSQL: qué aplicaciones de un cobro se hicieron con su saldo a favor (las que
 * publicaron su evento), también después de trasladarlas a una factura.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { AnulacionDeCobrosDrizzle } from './anulacion-de-cobros.drizzle.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarDocumento } from './cartera.soporte.js';
import { cobros } from './cobros.tablas.js';
import { armarEscenario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { TrasladosDeDeudaDrizzle } from './traslados-de-deuda.drizzle.js';

let e: Escenario;
let cobroId: string;
let cargos: string[];

const enTransaccion = <T>(operacion: Parameters<typeof enTransaccionSegura<T>>[1]) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), operacion);

const aplicacion = (cargoId: string) => ({
  empresaId: e.empresaId,
  clienteId: e.clienteId,
  cobroId,
  cargoId,
  monto: '10.00',
  fecha: '2026-03-01',
});

const trasladar = (cargoId: string, destinoId: string) =>
  enTransaccion(() =>
    new TrasladosDeDeudaDrizzle().trasladar({ cargoIds: [cargoId], destinoId, sustituidoEl: '2026-03-02' }),
  );

/** El cobro paga el primer cargo al registrarse y el segundo después; los dos se trasladan dos veces. */
beforeAll(async () => {
  e = await armarEscenario('aplicacionesdelsaldo');
  cargos = [];
  for (let numero = 0; numero < 6; numero += 1) {
    const [cargo] = await insertarDocumento(e, documentoDeCartera(e, { fechaEmision: '2026-03-01' }));
    cargos.push(cargo!.id);
  }
  cobroId = await enTransaccion(async (tx) => {
    const [cobro] = await tx
      .insert(cobros)
      .values(cobroDeCartera(e, { fecha: '2026-03-01' }))
      .returning();
    cobroId = cobro!.id;
    await tx.insert(aplicacionesDeCobros).values(aplicacion(cargos[0]!));
    return cobro!.id;
  });
  await enTransaccion((tx) => tx.insert(aplicacionesDeCobros).values(aplicacion(cargos[1]!)));
  await trasladar(cargos[0]!, cargos[2]!);
  await trasladar(cargos[1]!, cargos[3]!);
  await trasladar(cargos[2]!, cargos[4]!);
  await trasladar(cargos[3]!, cargos[5]!);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('las aplicaciones vigentes de un cobro', () => {
  it('siguen el traslado hasta la primera para saber si nacieron con el cobro', async () => {
    const vigentes = await enTransaccion(() => new AnulacionDeCobrosDrizzle().aplicacionesVigentes(cobroId));

    expect(Object.fromEntries(vigentes.map(({ cargoId, delSaldoAFavor }) => [cargoId, delSaldoAFavor]))).toEqual({
      [cargos[4]!]: false,
      [cargos[5]!]: true,
    });
  });
});
