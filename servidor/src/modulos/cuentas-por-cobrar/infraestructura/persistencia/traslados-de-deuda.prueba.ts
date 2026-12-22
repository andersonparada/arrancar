/**
 * Prueba de integración contra PostgreSQL: trasladar la deuda de dos comprobantes de control a la factura que los
 * regulariza (§6.4) no cambia ni un centavo del saldo del cliente, a ninguna fecha de corte.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import {
  armarEscenario,
  contextoDe,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { SaldosAlCorteDrizzle } from './saldos-al-corte.drizzle.js';
import { TrasladosDeDeudaDrizzle } from './traslados-de-deuda.drizzle.js';

let e: Escenario;
let comprobantes: string[];
let facturaId: string;
let abonoId: string;

const sembrar = async (cambios: Parameters<typeof documentoDeCartera>[1]) =>
  (await insertarDocumento(e, documentoDeCartera(e, cambios)))[0]!.id;

async function comprobante(numero: number): Promise<string> {
  const [venta] = await insertarVenta(
    e,
    ventaDeControl(e, { clienteId: e.clienteId, numero, numeroImpreso: `CV-${String(numero).padStart(6, '0')}` }),
  );
  return sembrar({
    origen: 'venta_de_control',
    tipo: 'comprobante_interno',
    ventaId: venta!.id,
    fechaEmision: '2026-01-10',
    saldoAlInicio: null,
  });
}

/** Cada comprobante de 100 recibe 30 del mismo cobro y el primero, además, 10 de una nota de abono. */
async function sembrarPagos(): Promise<void> {
  const [cobro] = await insertarCobro(e, cobroDeCartera(e, { fecha: '2026-02-01', monto: '60.00' }));
  abonoId = await sembrar({
    clase: 'abono',
    tipo: 'nota_de_abono',
    vencimiento: null,
    fechaEmision: '2026-02-01',
    total: '10.00',
    saldoAlInicio: null,
  });
  const comun = { empresaId: e.empresaId, clienteId: e.clienteId, fecha: '2026-02-01' };
  await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    for (const cargoId of comprobantes) {
      await tx.insert(aplicacionesDeCobros).values({ ...comun, cobroId: cobro!.id, cargoId, monto: '30.00' });
    }
    await tx.insert(aplicacionesDeAbonos).values({ ...comun, abonoId, cargoId: comprobantes[0]!, monto: '10.00' });
  });
}

beforeAll(async () => {
  e = await armarEscenario('trasladosdedeuda');
  comprobantes = [await comprobante(1), await comprobante(2)];
  await sembrarPagos();
  facturaId = await sembrar({ fechaEmision: '2026-03-01', total: '200.00', saldoAlInicio: '200.00' });
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const estadoAl = (corte: string | null) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = await new SaldosAlCorteDrizzle().documentosDelCliente(e.clienteId, corte);
    const saldos = new Map(documentos.map(({ documento, saldoCentavos }) => [documento.id, saldoCentavos]));
    const neto = documentos.reduce(
      (suma, { documento, saldoCentavos }) => suma + (documento.clase === 'cargo' ? saldoCentavos : -saldoCentavos),
      0,
    );
    return { saldos, neto };
  });

describe('traslado de la deuda a la factura', () => {
  it('no cambia el saldo del cliente ni antes ni después de la factura, y no duplica el uso del abono', async () => {
    const trasladar = new TrasladosDeDeudaDrizzle();
    await enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
      expect(await trasladar.tienenCastigosOAjustes(comprobantes)).toBe(false);
      await trasladar.trasladar({ cargoIds: comprobantes, destinoId: facturaId, sustituidoEl: '2026-03-01' });
      expect(await trasladar.sustituyeCargos(facturaId)).toBe(true);
    });

    const antes = await estadoAl('2026-02-15');
    expect(antes.neto).toBe(13_000);
    expect(antes.saldos.get(comprobantes[0]!)).toBe(6_000);
    expect(antes.saldos.has(facturaId)).toBe(false);
    expect(antes.saldos.get(abonoId)).toBe(0);

    for (const corte of ['2026-03-01', null]) {
      const despues = await estadoAl(corte);
      expect(despues.neto).toBe(13_000);
      expect(despues.saldos.get(facturaId)).toBe(13_000);
      expect(despues.saldos.has(comprobantes[0]!)).toBe(false);
      expect(despues.saldos.get(abonoId)).toBe(0);
    }
  });
});
