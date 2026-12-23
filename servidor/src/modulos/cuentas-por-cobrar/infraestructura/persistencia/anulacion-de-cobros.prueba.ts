/**
 * Prueba de integración contra PostgreSQL: lo que cuelga de un cobro que se anula, con la fecha desde la que contaba cada
 * línea en su cargo (la del cobro o, si es posterior, el día en que el cargo entró a la cartera).
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { AnulacionDeCobrosDrizzle } from './anulacion-de-cobros.drizzle.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { armarEscenario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

const COBRADO = '2026-02-01';
const INGRESADO = '2026-03-05';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('anulaciondecobros');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

/** Un cobro del 1 de febrero con Q90 y una retención de Q10 en ese cargo, tal como se leen para anularlo. */
async function loQueCuelga(cargo: object, fechaDeLaAplicacion: string) {
  const [documento] = await insertarDocumento(e, documentoDeCartera(e, { fechaEmision: '2026-01-10', ...cargo }));
  const [cobro] = await insertarCobro(e, cobroDeCartera(e, { fecha: COBRADO, monto: '90.00' }));
  const comun = { empresaId: e.empresaId, clienteId: e.clienteId, cobroId: cobro!.id, cargoId: documento!.id };
  return enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    await tx.insert(aplicacionesDeCobros).values({ ...comun, monto: '90.00', fecha: fechaDeLaAplicacion });
    await tx.insert(retencionesAplicadas).values({ ...comun, retencionRecibidaId: randomUUID(), monto: '10.00' });
    const anulaciones = new AnulacionDeCobrosDrizzle();
    return {
      aplicaciones: await anulaciones.aplicacionesVigentes(cobro!.id),
      retenciones: await anulaciones.retencionesVigentes(cobro!.id),
    };
  });
}

describe('lo que cuelga de un cobro que se anula', () => {
  it('si el cargo ya estaba en la cartera, cuenta desde el día del cobro', async () => {
    expect(await loQueCuelga({}, COBRADO)).toEqual({
      aplicaciones: [expect.objectContaining({ montoCentavos: 9_000, fecha: COBRADO })],
      retenciones: [expect.objectContaining({ montoCentavos: 1_000, fecha: COBRADO })],
    });
  });

  it('si el cargo entró después de cobrarse, la aplicación y la retención cuentan desde ese día', async () => {
    const ingresado = { origen: 'sin_auxiliar', documentoId: randomUUID(), ingresadoEl: INGRESADO };

    expect(await loQueCuelga(ingresado, INGRESADO)).toEqual({
      aplicaciones: [expect.objectContaining({ fecha: INGRESADO })],
      retenciones: [expect.objectContaining({ fecha: INGRESADO })],
    });
  });
});
