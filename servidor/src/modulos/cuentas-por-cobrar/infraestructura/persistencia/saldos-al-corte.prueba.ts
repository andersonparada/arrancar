/**
 * Prueba de integración contra PostgreSQL: el saldo derivado de un cargo y de un abono a distintas fechas de corte
 * (§3.6 de cartera). Cada movimiento cuenta desde su fecha y deja de contar el día en que se anuló o se desactivó.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { AnyPgTable } from 'drizzle-orm/pg-core';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { castigos, recuperaciones } from './castigos.tablas.js';
import { armarEscenario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { netoSegunElEstado, netoSegunLaCartera } from './reportes-de-cartera.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';
import { SaldosAlCorteDrizzle } from './saldos-al-corte.drizzle.js';

let e: Escenario;
let cargoId: string;
let abonoId: string;
let cargoAnuladoId: string;
let cargoRechazadoId: string;
let cargoSinCobroId: string;

beforeAll(async () => {
  e = await armarEscenario('saldosalcorte');
  await sembrarMovimientos();
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const meter = (tabla: AnyPgTable, valores: object) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(tabla)
      .values(valores as never)
      .returning(),
  );

const anulacion = (dia: string) => ({
  anuladoEn: new Date(`${dia}T18:00:00Z`),
  anuladoPor: e.usuarioA,
  motivoDeAnulacion: 'Prueba',
});

/** Un cargo de 1,000 y lo que le pasó: ver los saldos esperados en cada prueba. */
async function sembrarMovimientos(): Promise<void> {
  const [cargo] = await insertarDocumento(
    e,
    documentoDeCartera(e, { fechaEmision: '2026-01-10', total: '1000.00', saldoAlInicio: '1000.00' }),
  );
  const [abono] = await insertarDocumento(
    e,
    documentoDeCartera(e, {
      clase: 'abono',
      tipo: 'nota_de_credito',
      vencimiento: null,
      fechaEmision: '2026-02-10',
      total: '100.00',
      saldoAlInicio: null,
    }),
  );
  const [anulado] = await insertarDocumento(
    e,
    documentoDeCartera(e, {
      fechaEmision: '2026-01-10',
      estado: 'anulado',
      ...anulacion('2026-02-20'),
    }),
  );
  cargoId = cargo!.id;
  abonoId = abono!.id;
  cargoAnuladoId = anulado!.id;
  await sembrarCobrosYRetencion();
  await sembrarAplicacionDelAbono();
  await sembrarAjusteYCastigo();
  await sembrarCobrosRechazadoYAnulado();
}

/** Un cobro de 100 aplicado el 10 de marzo: rechazado el 12 (registrado el 2 de abril) y otro anulado el 15 (registrado el 3 de abril). */
async function sembrarCobrosRechazadoYAnulado(): Promise<void> {
  const registrado = (dia: string) => new Date(`${dia}T18:00:00Z`);
  const motivo = { motivo: 'Prueba' };
  const [rechazado] = await insertarDocumento(
    e,
    documentoDeCartera(e, { fechaEmision: '2026-03-01', total: '100.00', saldoAlInicio: '100.00' }),
  );
  const [anulado] = await insertarDocumento(
    e,
    documentoDeCartera(e, { fechaEmision: '2026-03-01', total: '100.00', saldoAlInicio: '100.00' }),
  );
  cargoRechazadoId = rechazado!.id;
  cargoSinCobroId = anulado!.id;
  const [cobroRechazado] = await insertarCobro(
    e,
    cobroDeCartera(e, {
      fecha: '2026-03-10',
      monto: '100.00',
      estado: 'rechazado',
      rechazadoEn: registrado('2026-04-02'),
      rechazadoPor: e.usuarioA,
      motivoDeRechazo: 'Sin fondos',
      fechaDeRechazo: '2026-03-12',
      ...motivo,
    }),
  );
  const [cobroAnulado] = await insertarCobro(
    e,
    cobroDeCartera(e, {
      fecha: '2026-03-10',
      monto: '100.00',
      estado: 'anulado',
      fechaDeAnulacion: '2026-03-15',
      ...anulacion('2026-04-03'),
    }),
  );
  const comun = {
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    monto: '100.00',
    fecha: '2026-03-10',
    vigente: false,
  };
  const baja = { actualizadoEn: registrado('2026-04-02') };
  await meter(aplicacionesDeCobros, { ...comun, ...baja, cobroId: cobroRechazado!.id, cargoId: cargoRechazadoId });
  await meter(aplicacionesDeCobros, { ...comun, ...baja, cobroId: cobroAnulado!.id, cargoId: cargoSinCobroId });
}

async function sembrarCobrosYRetencion(): Promise<void> {
  const [cobro] = await insertarCobro(e, cobroDeCartera(e, { fecha: '2026-02-01', monto: '300.00' }));
  const comun = { empresaId: e.empresaId, clienteId: e.clienteId, cobroId: cobro!.id, cargoId };
  await meter(aplicacionesDeCobros, { ...comun, monto: '300.00', fecha: '2026-02-01' });
  await meter(retencionesAplicadas, { ...comun, retencionRecibidaId: randomUUID(), monto: '10.00' });
}

/** El abono de 100 se aplicó al cargo el 10 de febrero y se quitó el 15 de marzo. */
async function sembrarAplicacionDelAbono(): Promise<void> {
  await meter(aplicacionesDeAbonos, {
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    abonoId,
    cargoId,
    monto: '100.00',
    fecha: '2026-02-10',
    vigente: false,
    actualizadoEn: new Date('2026-03-15T18:00:00Z'),
  });
}

/** Un ajuste de 5 el 20 de febrero; un castigo de 200 el 5 de marzo, anulado el 10 de abril; una recuperación de 50 el 20 de marzo. */
async function sembrarAjusteYCastigo(): Promise<void> {
  await meter(ajustesDeSaldo, {
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    documentoId: cargoId,
    monto: '5.00',
    fecha: '2026-02-20',
    causa: 'baja_de_abono',
    motivo: 'Centavos',
  });
  const [castigo] = (await meter(castigos, {
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    cargoId,
    numero: 9001,
    anioDeNumero: 0,
    fecha: '2026-03-05',
    monto: '200.00',
    causa: 'gestion_agotada',
    motivo: 'No responde',
    respaldo: 'Llamadas',
    regimenIsrDeLaEmpresa: 'opcional_simplificado',
    estado: 'anulado',
    ...anulacion('2026-04-10'),
  })) as { id: string }[];
  await meter(recuperaciones, {
    empresaId: e.empresaId,
    castigoId: castigo!.id,
    fecha: '2026-03-20',
    monto: '50.00',
    motivo: 'Pagó una parte',
  });
}

const saldosAl = (corte: string | null) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = await new SaldosAlCorteDrizzle().documentosDelCliente(e.clienteId, corte);
    return new Map(documentos.map(({ documento, saldoCentavos }) => [documento.id, saldoCentavos]));
  });

describe('saldo de un cargo a una fecha de corte', () => {
  it.each([
    ['antes de emitirse, no existe', '2026-01-05', undefined],
    ['sin movimientos, es el total', '2026-01-31', '1000.00'],
    ['con el cobro y la retención del 1 de febrero', '2026-02-05', '690.00'],
    ['con la nota aplicada y el ajuste', '2026-02-25', '585.00'],
    ['con el castigo, que todavía no se había anulado', '2026-03-10', '385.00'],
    ['con la nota ya quitada y la recuperación', '2026-03-20', '535.00'],
    ['con el castigo ya anulado', '2026-04-15', '735.00'],
    ['hoy, solo lo vigente', null, '735.00'],
  ] as const)('%s', async (_caso, corte, esperado) => {
    const saldo = (await saldosAl(corte)).get(cargoId);
    expect(saldo).toBe(esperado === undefined ? undefined : aCentavos(esperado));
  });

  it('un cargo anulado cuenta hasta el día en que se anuló', async () => {
    expect((await saldosAl('2026-02-10')).get(cargoAnuladoId)).toBe(aCentavos('100.00'));
    expect((await saldosAl('2026-02-25')).has(cargoAnuladoId)).toBe(false);
    expect((await saldosAl(null)).has(cargoAnuladoId)).toBe(false);
  });
});

describe('saldo libre de un abono a una fecha de corte', () => {
  it.each([
    ['antes de emitirse, no existe', '2026-02-05', undefined],
    ['aplicado entero a su cargo', '2026-02-25', '0.00'],
    ['libre otra vez al quitar la aplicación', '2026-03-20', '100.00'],
    ['hoy, libre', null, '100.00'],
  ] as const)('%s', async (_caso, corte, esperado) => {
    const saldo = (await saldosAl(corte)).get(abonoId);
    expect(saldo).toBe(esperado === undefined ? undefined : aCentavos(esperado));
  });
});

describe('baja de un cobro por su fecha, no por el día en que se registró', () => {
  it.each([
    { caso: 'rechazado: pagado antes del rechazo', cual: 'rechazado', corte: '2026-03-11', esperado: '0.00' },
    {
      caso: 'rechazado: debe todo desde el rechazo, aunque se registró en abril',
      cual: 'rechazado',
      corte: '2026-03-31',
      esperado: '100.00',
    },
    { caso: 'anulado: pagado antes de su anulación', cual: 'anulado', corte: '2026-03-14', esperado: '0.00' },
    {
      caso: 'anulado: debe todo desde su fecha de anulación',
      cual: 'anulado',
      corte: '2026-03-31',
      esperado: '100.00',
    },
  ])('$caso', async ({ cual, corte, esperado }) => {
    const id = cual === 'rechazado' ? cargoRechazadoId : cargoSinCobroId;
    expect((await saldosAl(corte)).get(id)).toBe(aCentavos(esperado));
  });
});

describe('los reportes de cartera cuentan lo mismo que los saldos', () => {
  const cortes = [
    ...['2026-01-05', '2026-01-31', '2026-02-05', '2026-02-12', '2026-02-25', '2026-03-05', '2026-03-11'],
    ...['2026-03-13', '2026-03-16', '2026-03-25', '2026-04-05', '2026-04-15', '2027-01-01'],
  ];

  it.each(cortes)('al %s, la cartera y el estado de cuenta suman el neto de los documentos', async (corte) => {
    const documentos = await enTransaccionSegura(contextoDe(e, e.usuarioA), () =>
      new SaldosAlCorteDrizzle().documentosDelCliente(e.clienteId, corte),
    );
    const neto = documentos.reduce(
      (suma, { documento, saldoCentavos }) => suma + (documento.clase === 'cargo' ? saldoCentavos : -saldoCentavos),
      0,
    );
    expect(await netoSegunLaCartera(e, corte)).toBe(neto);
    expect(await netoSegunElEstado(e, corte)).toBe(neto);
  });
});
