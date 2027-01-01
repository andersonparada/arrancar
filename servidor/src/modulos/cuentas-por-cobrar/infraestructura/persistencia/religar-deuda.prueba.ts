/**
 * Prueba de integración contra PostgreSQL (VCJ-9): ligar, anular, volver a ligar y volver a anular no cambia el saldo
 * del cliente a ninguna fecha, ni según la cartera ni según su estado de cuenta, con recibo, nota de abono y ajuste, y
 * con la segunda factura fechada antes o después de que se anulara la primera.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { diaDeEntrada } from '../../dominio/documento-por-cobrar.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos } from './aplicaciones.tablas.js';
import { documentoDeCartera, insertarDocumento } from './cartera.soporte.js';
import {
  aplicar,
  comprobante,
  crearClienteDeCartera,
  facturaDelLibro,
  recibo,
  trasladar,
} from './clases-de-cartera.soporte.js';
import { armarEscenario, comoPropietario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { LiberacionesDeSaldoDrizzle } from './liberaciones-de-saldo.drizzle.js';
import { netoSegunElEstado, netoSegunLaCartera } from './reportes-de-cartera.soporte.js';
import { TrasladosDeDeudaDrizzle } from './traslados-de-deuda.drizzle.js';
import { ventasPagadasAntesDe } from './ventas-pagadas-antes-del-inicio.sql.js';

let e: Escenario;

/** Antes y después de cada hecho: la venta (5-ene), la factura (20-ene) y sus anulaciones (1-mar y 10-abr). */
const CORTES = [
  ...['2026-01-08', '2026-01-19', '2026-01-25', '2026-02-15', '2026-03-01'],
  ...['2026-03-05', '2026-03-15', '2026-04-10', '2026-04-15'],
];

beforeAll(async () => {
  e = await armarEscenario('religardeuda');
});

afterAll(async () => {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

/** Un comprobante de Q100 con un recibo de Q40, Q10 de una nota de abono de Q20 y Q3 de ajuste. */
async function sembrar(nombre: string) {
  const clienteId = await crearClienteDeCartera(e, nombre);
  const cargoId = await comprobante(e, { clienteId, total: '100.00', fecha: '2026-01-05' });
  const comun = { clienteId, fecha: '2026-01-10' };
  const cobroId = await recibo(e, { ...comun, monto: '40.00', clase: 'pago_de_control' });
  await aplicar(e, { ...comun, cobroId, cargoId, monto: '40.00' });
  const nota = { clienteId, clase: 'abono' as const, tipo: 'nota_de_abono' as const, vencimiento: null };
  const importes = { fechaEmision: '2026-01-10', total: '20.00', saldoAlInicio: '20.00' };
  const [abono] = await insertarDocumento(e, documentoDeCartera(e, { ...nota, ...importes }));
  await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    const fila = { empresaId: e.empresaId, ...comun };
    await tx.insert(aplicacionesDeAbonos).values({ ...fila, abonoId: abono!.id, cargoId, monto: '10.00' });
    const ajuste = { causa: 'diferencia_menor' as const, motivo: 'Centavos', monto: '3.00' };
    await tx.insert(ajustesDeSaldo).values({ ...fila, ...ajuste, documentoId: cargoId });
  });
  return { clienteId, cargoId, cobroId, abonoId: abono!.id };
}

type Deuda = Awaited<ReturnType<typeof sembrar>>;

/** Las bajas de un traslado quedan con la hora de la prueba: se les pone la del hecho que se está contando. */
async function fecharBajas(documentoId: string, dia: string): Promise<void> {
  const momento = `${dia}T18:00:00Z`;
  for (const tabla of ['aplicaciones_de_cobros', 'aplicaciones_de_abonos']) {
    const sql = `update cuentas_por_cobrar.${tabla} set actualizado_en = $2 where cargo_id = $1 and not vigente`;
    await comoPropietario(sql, [documentoId, momento]);
  }
  await comoPropietario(
    `update cuentas_por_cobrar.ajustes_de_saldo set anulado_en = $2 where documento_id = $1 and estado = 'anulado'`,
    [documentoId, momento],
  );
}

/** Como `RecibirDocumento`: la factura entra cuando termina el último tramo de sus comprobantes. */
async function ligar({ clienteId, cargoId }: Deuda, fecha: string): Promise<string> {
  const fin = await enTransaccionSegura(contextoDe(e, e.usuarioA), () =>
    new TrasladosDeDeudaDrizzle().finDelUltimoTramo([cargoId]),
  );
  const ingresadoEl = fin !== null && fin > fecha ? fin : undefined;
  const facturaId = await facturaDelLibro(e, { clienteId, total: '100.00', fecha, ingresadoEl });
  await trasladar(e, { clienteId, comprobantes: [cargoId], facturaId, totalCentavos: 10_000 });
  await fecharBajas(cargoId, diaDeEntrada({ fechaEmision: fecha, ingresadoEl: ingresadoEl ?? null }));
  return facturaId;
}

async function anular(facturaId: string, dia: string): Promise<void> {
  await enTransaccionSegura(contextoDe(e, e.usuarioA), () =>
    new TrasladosDeDeudaDrizzle().deshacer({ facturaId, hasta: dia }),
  );
  await fecharBajas(facturaId, dia);
  await comoPropietario(
    `update cuentas_por_cobrar.documentos set estado = 'anulado', anulado_en = $2, anulado_por = $3,
       motivo_de_anulacion = 'Anulada en la SAT' where id = $1`,
    [facturaId, `${dia}T18:00:00Z`, e.usuarioA],
  );
}

const netos = async (clienteId: string) => {
  const filas: [string, number, number][] = [];
  for (const corte of CORTES) {
    const cartera = await netoSegunLaCartera({ ...e, clienteId }, corte);
    filas.push([corte, cartera, await netoSegunElEstado({ ...e, clienteId }, corte)]);
  }
  return filas;
};

const ultimaLiberacion = ({ cobroId, abonoId }: Deuda) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), () =>
    new LiberacionesDeSaldoDrizzle().ultima([{ cobroId }, { abonoId }] as never),
  );

describe('ligar dos veces la misma deuda', () => {
  it.each([
    ['posterior a la anulación', '2026-03-10'],
    ['anterior a la anulación', '2026-01-20'],
  ])('con la segunda factura %s, ningún corte cambia ni se libera dinero', async (nombre, segunda) => {
    const deuda = await sembrar(`Deudor ${nombre}`);
    const antes = await netos(deuda.clienteId);
    expect(antes.every(([, cartera, estado]) => cartera === estado)).toBe(true);

    const primera = await ligar(deuda, '2026-01-20');
    expect(await netos(deuda.clienteId)).toEqual(antes);
    await anular(primera, '2026-03-01');
    expect(await netos(deuda.clienteId)).toEqual(antes);
    const otra = await ligar(deuda, segunda);
    expect(await netos(deuda.clienteId)).toEqual(antes);
    expect(await ultimaLiberacion(deuda)).toBeNull();
    await anular(otra, '2026-04-10');
    expect(await netos(deuda.clienteId)).toEqual(antes);
    expect(await ultimaLiberacion(deuda)).toBeNull();
  });
});

/** Las ventas que la revisión de la fecha de inicio ve ya pagadas el día anterior a `fechaDeInicio`. */
const pagadasAntesDe = (fechaDeInicio: string) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    const { rows } = await tx.execute<{ total: number }>(ventasPagadasAntesDe(fechaDeInicio));
    return rows[0]!.total;
  });

describe('las ventas pagadas antes de la fecha de inicio, con una factura que volvió a ligar', () => {
  it('cuentan una sola vez con cualquier fecha', async () => {
    const clienteId = await crearClienteDeCartera(e, 'Pagada entera');
    const cargoId = await comprobante(e, { clienteId, total: '100.00', fecha: '2025-01-05' });
    const pago = { clienteId, fecha: '2025-01-08', monto: '100.00' };
    await aplicar(e, { ...pago, cobroId: await recibo(e, { ...pago, clase: 'pago_de_control' }), cargoId });
    const deuda = { clienteId, cargoId } as Deuda;
    const fechas = ['2025-01-15', '2025-02-16', '2025-03-06', '2025-05-01'];
    const contadas = () => Promise.all(fechas.map(pagadasAntesDe));
    const antes = await contadas();

    const primera = await ligar(deuda, '2025-01-20');
    await anular(primera, '2025-03-01');
    // Fechada antes que la primera: sin su día de entrada se contaría además del comprobante.
    await ligar(deuda, '2025-01-10');

    // Las de las demás pruebas del archivo no están pagadas: cada fecha ve solo esta venta, una vez.
    expect([antes, await contadas()]).toEqual([fechas.map(() => 1), fechas.map(() => 1)]);
  });
});
