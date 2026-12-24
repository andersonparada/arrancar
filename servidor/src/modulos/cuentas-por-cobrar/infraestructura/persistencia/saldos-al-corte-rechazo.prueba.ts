/**
 * Prueba de integración contra PostgreSQL: la diferencia perdonada vuelve a deberse el mismo día que el pago, la fecha
 * del rechazo en el banco, aunque el rechazo (y la anulación del ajuste) se registren después.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { ConsultasDeLaCargaDrizzle } from './consultas-de-la-carga.drizzle.js';
import { armarEscenario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { SaldosAlCorteDrizzle } from './saldos-al-corte.drizzle.js';

let e: Escenario;
let deDiciembre: Escenario;
let cargos: { rechazado: string; cambioDeMes: string; ajusteSinCobro: string };

const aMedioDia = (dia: string) => new Date(`${dia}T18:00:00Z`);

interface Rechazo {
  cobrado: string;
  rechazado: string;
  registrado: string;
}

/** Una factura de Q101.00 cargada como saldo inicial. */
async function factura(escenario: Escenario): Promise<string> {
  const [cargo] = await insertarDocumento(
    escenario,
    documentoDeCartera(escenario, { fechaEmision: '2026-10-01', total: '101.00', saldoAlInicio: '101.00' }),
  );
  return cargo!.id;
}

/** Un ajuste de Q1.00 sobre el cargo, anulado el día en que se registró la baja. */
async function perdonar(
  escenario: Escenario,
  datos: { cargoId: string; cobroId?: string; fecha: string; anulado: string },
) {
  const { cargoId, cobroId, fecha, anulado } = datos;
  await enTransaccionSegura(contextoDe(escenario, escenario.usuarioA), (tx) =>
    tx.insert(ajustesDeSaldo).values({
      empresaId: escenario.empresaId,
      clienteId: escenario.clienteId,
      documentoId: cargoId,
      monto: '1.00',
      fecha,
      causa: 'diferencia_menor',
      motivo: 'Centavos',
      cobroId: cobroId ?? null,
      estado: 'anulado',
      anuladoEn: aMedioDia(anulado),
      anuladoPor: escenario.usuarioA,
      motivoDeAnulacion: 'Prueba',
    }),
  );
}

/** Un cheque de Q100.00 aplicado a la factura, con Q1.00 perdonado, y rechazado después. */
async function chequeRechazado(escenario: Escenario, { cobrado, rechazado, registrado }: Rechazo): Promise<string> {
  const cargoId = await factura(escenario);
  const [cobro] = await insertarCobro(
    escenario,
    cobroDeCartera(escenario, {
      fecha: cobrado,
      monto: '100.00',
      estado: 'rechazado',
      rechazadoEn: aMedioDia(registrado),
      rechazadoPor: escenario.usuarioA,
      motivoDeRechazo: 'Sin fondos',
      fechaDeRechazo: rechazado,
    }),
  );
  await enTransaccionSegura(contextoDe(escenario, escenario.usuarioA), (tx) =>
    tx.insert(aplicacionesDeCobros).values({
      empresaId: escenario.empresaId,
      clienteId: escenario.clienteId,
      cobroId: cobro!.id,
      cargoId,
      monto: '100.00',
      fecha: cobrado,
      vigente: false,
      actualizadoEn: aMedioDia(registrado),
    }),
  );
  await perdonar(escenario, { cargoId, cobroId: cobro!.id, fecha: cobrado, anulado: registrado });
  return cargoId;
}

beforeAll(async () => {
  e = await armarEscenario('saldosrechazo');
  deDiciembre = await armarEscenario('saldosrechazoinicio');
  cargos = {
    rechazado: await chequeRechazado(e, { cobrado: '2026-12-01', rechazado: '2026-12-15', registrado: '2026-12-22' }),
    cambioDeMes: await chequeRechazado(e, { cobrado: '2026-11-10', rechazado: '2026-11-30', registrado: '2026-12-05' }),
    ajusteSinCobro: await factura(e),
  };
  await perdonar(e, { cargoId: cargos.ajusteSinCobro, fecha: '2026-12-01', anulado: '2026-12-22' });
  await chequeRechazado(deDiciembre, { cobrado: '2026-12-01', rechazado: '2026-12-15', registrado: '2026-12-22' });
});

afterAll(async () => {
  await limpiarEscenario(e);
  await limpiarEscenario(deDiciembre);
  await grupoConexiones.end();
});

const saldoAl = (cargoId: string, corte: string) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = await new SaldosAlCorteDrizzle().documentosDelCliente(e.clienteId, corte);
    return documentos.find(({ documento }) => documento.id === cargoId)?.saldoCentavos;
  });

describe('la diferencia de un cheque rechazado, a una fecha de corte', () => {
  it.each([
    { cargo: 'rechazado' as const, corte: '2026-12-14', esperado: '0.00' },
    { cargo: 'rechazado' as const, corte: '2026-12-15', esperado: '101.00' },
    { cargo: 'rechazado' as const, corte: '2026-12-17', esperado: '101.00' },
    { cargo: 'rechazado' as const, corte: '2026-12-22', esperado: '101.00' },
    { cargo: 'cambioDeMes' as const, corte: '2026-11-29', esperado: '0.00' },
    { cargo: 'cambioDeMes' as const, corte: '2026-11-30', esperado: '101.00' },
    { cargo: 'ajusteSinCobro' as const, corte: '2026-12-17', esperado: '100.00' },
    { cargo: 'ajusteSinCobro' as const, corte: '2026-12-22', esperado: '101.00' },
  ])('$cargo al $corte debe $esperado', async ({ cargo, corte, esperado }) => {
    expect(await saldoAl(cargos[cargo], corte)).toBe(aCentavos(esperado));
  });

  it.each([
    { inicio: '2026-12-15', primero: '2026-12-01' },
    { inicio: '2026-12-18', primero: null },
  ])('sobre un saldo inicial, con inicio el $inicio el primer movimiento es $primero', async ({ inicio, primero }) => {
    const impide = await enTransaccionSegura(contextoDe(deDiciembre, deDiciembre.usuarioA), () =>
      new ConsultasDeLaCargaDrizzle().primerMovimientoAntesDe(inicio),
    );

    expect(impide?.fecha ?? null).toBe(primero);
  });
});
