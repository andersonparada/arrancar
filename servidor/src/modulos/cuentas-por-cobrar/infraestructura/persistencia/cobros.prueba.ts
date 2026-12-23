/**
 * Prueba de integración contra PostgreSQL: los checks, los únicos, las llaves y los privilegios de `cobros` (forma y
 * medio, numeración del recibo, rechazo, anticipos y llave hacia la caja).
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cobroDeCartera, insertarCobro } from './cartera.soporte.js';
import { cobros } from './cobros.tablas.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

let e: Escenario;
let recibosDeCobro: string;
let recibosDePago: string;

beforeAll(async () => {
  e = await armarEscenario('cobroscartera');
  const filas = await comoPropietario<{ id: string; documento: string }>(
    `select id, documento from cuentas_por_cobrar.numeraciones_de_control where empresa_id = $1`,
    [e.empresaId],
  );
  recibosDeCobro = filas.find((fila) => fila.documento === 'recibo_de_cobro')!.id;
  recibosDePago = filas.find((fila) => fila.documento === 'recibo_de_pago')!.id;
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;
const impreso = (prefijo: string, numero: number) => `${prefijo}-${String(numero).padStart(6, '0')}`;

/** Un cobro directo en efectivo con su recibo `RC-…` (las formas con dinero llevan numeración). */
const conRecibo = (numero: number, cambios: Partial<typeof cobros.$inferInsert> = {}) =>
  cobroDeCartera(e, {
    forma: 'directo',
    medio: 'efectivo',
    numeracionId: recibosDeCobro,
    numero,
    numeroImpreso: impreso('RC', numero),
    ...cambios,
  });

const rechazo = {
  rechazadoEn: new Date(),
  rechazadoPor: randomUUID(),
  motivoDeRechazo: 'Sin fondos',
  fechaDeRechazo: HOY,
};

describe('un cobro', () => {
  it('se guarda directo con su recibo, o sin numeración si es un saldo inicial', async () => {
    const [directo] = await insertarCobro(e, conRecibo(1));
    const [inicial] = await insertarCobro(e, cobroDeCartera(e));

    expect(directo).toMatchObject({ documentoDeRecibo: 'recibo_de_cobro', estado: 'vigente', moneda: 'GTQ' });
    expect(inicial).toMatchObject({ numeracionId: null, documentoDeRecibo: 'recibo_de_cobro' });
  });

  it.each([
    ['con una forma desconocida', { forma: 'regalo' }, 'cobros_forma_valida'],
    ['directo sin medio', { medio: null }, 'cobros_medio_obligatorio'],
    ['directo con un medio desconocido', { medio: 'oro' }, 'cobros_medio_valido'],
    ['directo con transferencia sin referencia', { medio: 'transferencia' }, 'cobros_referencia_en_directo'],
    ['directo con cheque sin su banco', { medio: 'cheque', referencia: '12345' }, 'cobros_cheque_con_numero_y_banco'],
    ['con monto cero', { monto: '0' }, 'cobros_monto_segun_forma'],
    ['solo retenciones con dinero', { forma: 'solo_retenciones' }, 'cobros_monto_segun_forma'],
    ['de depósito sin su movimiento de banco', { forma: 'deposito' }, 'cobros_movimiento_de_banco_segun_forma'],
    ['con comisión fuera de la tarjeta', { comision: '1.00' }, 'cobros_comision_solo_en_tarjeta'],
    ['en dólares', { moneda: 'USD' }, 'cobros_solo_quetzales'],
    ['con un número impreso que no es su número', { numeroImpreso: 'RC-000009' }, 'cobros_numero_impreso_es_el_numero'],
    ['con un número impreso mal formado', { numeroImpreso: 'rc-000100' }, 'cobros_numero_impreso_formato'],
    ['con el año de numeración sin el año impreso', { anioDeNumero: 2026 }, 'cobros_numero_impreso_con_el_anio'],
    ['anulado sin quién ni por qué', { estado: 'anulado' }, 'cobros_anulacion_completa'],
    ['rechazado sin sus datos', { estado: 'rechazado' }, 'cobros_rechazo_completo'],
    ['rechazado siendo efectivo', { estado: 'rechazado', ...rechazo }, 'cobros_rechazo_solo_de_cheques'],
    ['de caja sin caja', { forma: 'caja' }, 'cobros_caja_segun_forma'],
    [
      'con un tipo de movimiento de caja sin movimiento',
      { tipoDeMovimientoDeCaja: 'abono_de_cartera' },
      'cobros_movimiento_de_caja_con_tipo',
    ],
    [
      'de anticipo de servicio sin fecha pactada',
      { naturalezaDeAnticipo: 'servicio' },
      'cobros_fecha_pactada_en_servicio',
    ],
    [
      'con el DTE de anticipo incompleto',
      { naturalezaDeAnticipo: 'servicio', fechaPactadaDePrestacion: HOY, autorizacionFelDeAnticipo: randomUUID() },
      'cobros_dte_de_anticipo_completo',
    ],
    [
      'con el DTE de anticipo de un bien',
      {
        naturalezaDeAnticipo: 'bien',
        autorizacionFelDeAnticipo: randomUUID(),
        serieDeAnticipo: 'A',
        numeroDeAnticipo: '1',
      },
      'cobros_dte_de_anticipo_solo_de_servicio',
    ],
  ] as const)('rechaza un cobro %s', async (_caso, cambios, restriccion) => {
    const error = await constraintDe(insertarCobro(e, conRecibo(100, cambios as never)));

    expect(error).toBe(restriccion);
  });

  it('los pagos sin recibo exigen su motivo, y los saldos iniciales y la apertura no llevan numeración', async () => {
    const apertura = cobroDeCartera(e, { forma: 'cuenta_de_apertura' });

    expect(await constraintDe(insertarCobro(e, apertura))).toBe('cobros_motivo_en_apertura');
    expect(
      await constraintDe(insertarCobro(e, { ...apertura, motivo: 'Cobrado antes', numeracionId: recibosDeCobro })),
    ).toBe('cobros_numeracion_segun_forma');
    expect(await errorDePostgres(insertarCobro(e, { ...apertura, motivo: 'Cobrado antes' }))).toBeUndefined();
    expect(await constraintDe(insertarCobro(e, conRecibo(101, { numeracionId: null })))).toBe(
      'cobros_numeracion_segun_forma',
    );
    expect(await constraintDe(insertarCobro(e, cobroDeCartera(e, { numeroImpreso: 'RC-000001' })))).toBe(
      'cobros_numero_impreso_con_numeracion',
    );
  });

  it('el número es único por numeración y, sin numeración, por año', async () => {
    await insertarCobro(e, conRecibo(110));
    const repetido = await constraintDe(insertarCobro(e, conRecibo(110)));
    const sinNumeracion = cobroDeCartera(e, { numero: 7777 });
    await insertarCobro(e, sinNumeracion);

    expect(repetido).toBe('cobros_numero_con_numeracion_unico');
    expect(await constraintDe(insertarCobro(e, sinNumeracion))).toBe('cobros_numero_sin_numeracion_unico');
  });

  it('un recibo de pago nunca toma la numeración del recibo de cobro, ni al revés', async () => {
    const pago = conRecibo(120, {
      claseDeRecibo: 'pago_de_control',
      numeracionId: recibosDePago,
      numeroImpreso: impreso('RP', 120),
    });

    expect(await errorDePostgres(insertarCobro(e, pago))).toBeUndefined();
    expect(
      await constraintDe(
        insertarCobro(e, { ...pago, numero: 121, numeroImpreso: impreso('RP', 121), claseDeRecibo: 'cobro' }),
      ),
    ).toBe('cobros_numeracion_fk');
  });

  it('un cheque rechazado guarda su rechazo sin movimiento si nunca tuvo uno (directo)', async () => {
    const cheque = conRecibo(130, { medio: 'cheque', referencia: '555', bancoDelCheque: 'Banco' });
    const [guardado] = await insertarCobro(e, cheque);
    const rechazar = (valores: Partial<typeof cobros.$inferInsert>) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.update(cobros).set(valores).where(eq(cobros.id, guardado!.id)),
      );

    expect(
      await errorDePostgres(rechazar({ estado: 'rechazado', ...rechazo, rechazadoPor: e.usuarioA })),
    ).toBeUndefined();
    // Un cheque sin movimiento sí puede llevar el débito (§8.5): la base solo exige que exista.
    expect(await constraintDe(rechazar({ movimientoDeRechazoId: randomUUID() }))).toBe(
      'cobros_movimiento_de_rechazo_fk',
    );
  });

  it('un débito de rechazo no va en un cobro que sigue vigente', async () => {
    const [guardado] = await insertarCobro(
      e,
      conRecibo(131, { medio: 'cheque', referencia: '556', bancoDelCheque: 'B' }),
    );

    const conDebito = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.update(cobros).set({ movimientoDeRechazoId: randomUUID() }).where(eq(cobros.id, guardado!.id)),
    );

    expect(await constraintDe(conDebito)).toBe('cobros_movimiento_de_rechazo');
  });

  it('el DTE de un anticipo se guarda una sola vez', async () => {
    const dte = {
      naturalezaDeAnticipo: 'servicio' as const,
      fechaPactadaDePrestacion: '2026-12-31',
      autorizacionFelDeAnticipo: randomUUID(),
      serieDeAnticipo: 'A',
      numeroDeAnticipo: '77',
    };
    await insertarCobro(e, conRecibo(140, dte));

    expect(await constraintDe(insertarCobro(e, conRecibo(141, dte)))).toBe('cobros_dte_de_anticipo_unico');
  });

  it('la fecha pactada de prestación y la referencia del contrato no se corrigen', async () => {
    const [cobro] = await insertarCobro(
      e,
      conRecibo(145, {
        naturalezaDeAnticipo: 'servicio',
        fechaPactadaDePrestacion: '2026-12-31',
        autorizacionFelDeAnticipo: randomUUID(),
        serieDeAnticipo: 'A',
        numeroDeAnticipo: '78',
      }),
    );
    const cambiar = (valores: Partial<typeof cobros.$inferInsert>) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.update(cobros).set(valores).where(eq(cobros.id, cobro!.id)),
      );

    expect((await errorDePostgres(cambiar({ fechaPactadaDePrestacion: '2027-01-31' })))?.code).toBe('42501');
    expect((await errorDePostgres(cambiar({ referenciaDeContrato: 'C-2' })))?.code).toBe('42501');
  });

  it('no se borra, no cambia su monto ni el recibo, y otro cliente de otra cuenta no pasa la llave', async () => {
    const [cobro] = await insertarCobro(e, conRecibo(150));
    const cambiar = (valores: Partial<typeof cobros.$inferInsert>) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.update(cobros).set(valores).where(eq(cobros.id, cobro!.id)),
      );
    const borrar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.delete(cobros).where(eq(cobros.id, cobro!.id)),
    );

    expect((await errorDePostgres(borrar))?.code).toBe('42501');
    expect((await errorDePostgres(cambiar({ monto: '1.00' })))?.code).toBe('42501');
    expect((await errorDePostgres(cambiar({ numeroImpreso: 'RC-000151', numero: 151 })))?.code).toBe('42501');
    expect(await constraintDe(insertarCobro(e, conRecibo(152, { clienteId: randomUUID() })))).toBe('cobros_cliente_fk');
  });
});

describe('la llave hacia la caja', () => {
  const movimiento = (tipo: 'abono_de_cartera' | 'retiro') =>
    enTransaccionSegura(contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), async (tx) => {
      const [fila] = await tx
        .insert(movimientosDeCaja)
        .values({
          empresaId: e.empresaId,
          turnoId: e.turnoId,
          cajaId: e.cajaId,
          numero: Math.floor(Math.random() * 1e6),
          anioDeNumero: 0,
          tipo,
          confirmacion: 'no_aplica',
          medioId: e.medioId,
          monto: '40.00',
        })
        .returning();
      return fila!;
    });
  const deCaja = (numero: number, movimientoDeCajaId: string, cambios: Partial<typeof cobros.$inferInsert> = {}) =>
    conRecibo(numero, {
      forma: 'caja',
      cajaId: e.cajaId,
      movimientoDeCajaId,
      tipoDeMovimientoDeCaja: 'abono_de_cartera',
      ...cambios,
    });

  it('un cobro de caja apunta a un abono de cartera y a uno solo, y nunca a un retiro', async () => {
    const abono = await movimiento('abono_de_cartera');
    const retiro = await movimiento('retiro');

    expect(await errorDePostgres(insertarCobro(e, deCaja(160, abono.id)))).toBeUndefined();
    expect(await constraintDe(insertarCobro(e, deCaja(161, abono.id)))).toBe('cobros_movimiento_de_caja_unico');
    expect(await constraintDe(insertarCobro(e, deCaja(162, retiro.id)))).toBe('cobros_movimiento_de_caja_fk');
  });

  it('un cobro de caja lleva exactamente una referencia, el movimiento o el pago', async () => {
    const abono = await movimiento('abono_de_cartera');
    const sinReferencia = deCaja(170, abono.id, { movimientoDeCajaId: null, tipoDeMovimientoDeCaja: null });
    const conPagoDeOtraCaja = deCaja(171, abono.id, { pagoDeVentaId: randomUUID() });

    expect(await constraintDe(insertarCobro(e, sinReferencia))).toBe('cobros_una_referencia_de_caja');
    expect(await constraintDe(insertarCobro(e, conPagoDeOtraCaja))).toBe('cobros_una_referencia_de_caja');
  });
});
