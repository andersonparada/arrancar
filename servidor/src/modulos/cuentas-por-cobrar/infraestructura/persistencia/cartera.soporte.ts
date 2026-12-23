import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { contextoDe, HOY, type Escenario } from './escenario.soporte.js';

type Documento = typeof documentosDeCartera.$inferInsert;
type Cobro = typeof cobros.$inferInsert;

let consecutivo = 1000;
const siguiente = () => ++consecutivo;

/** Una factura por cobrar (cargo de saldo inicial) válida del cliente del escenario; cada prueba cambia solo lo suyo. */
export function documentoDeCartera(e: Escenario, cambios: Partial<Documento> = {}): Documento {
  return {
    empresaId: e.empresaId,
    origen: 'saldo_inicial',
    clase: 'cargo',
    tipo: 'factura',
    clienteId: e.clienteId,
    numero: String(siguiente()),
    fechaEmision: HOY,
    vencimiento: '2026-12-20',
    total: '100.00',
    saldoAlInicio: '100.00',
    ...cambios,
  };
}

/** Un cobro directo en efectivo, sin numeración (como un saldo inicial no la lleva, se usa `saldo_inicial`). */
export function cobroDeCartera(e: Escenario, cambios: Partial<Cobro> = {}): Cobro {
  return {
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    numero: siguiente(),
    anioDeNumero: 0,
    forma: 'saldo_inicial',
    claseDeRecibo: 'cobro',
    fecha: HOY,
    monto: '40.00',
    ...cambios,
  };
}

export const insertarDocumento = (e: Escenario, valores: Documento) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.insert(documentosDeCartera).values(valores).returning());

export const insertarCobro = (e: Escenario, valores: Cobro) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.insert(cobros).values(valores).returning());

/** Un documento y un cobro ya guardados del mismo cliente, para las pruebas de lo que cuelga de ellos. */
export async function documentoYCobro(e: Escenario, clienteId = e.clienteId) {
  const [documento] = await insertarDocumento(e, documentoDeCartera(e, { clienteId }));
  const [cobro] = await insertarCobro(e, cobroDeCartera(e, { clienteId }));
  return { documento: documento!, cobro: cobro! };
}
