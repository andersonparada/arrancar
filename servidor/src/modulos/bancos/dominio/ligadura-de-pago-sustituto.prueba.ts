import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  NotaDeCreditoNoLigable,
  PagoSustitutoConOrigen,
  PagoSustitutoNoLigable,
} from './errores-de-cheque-de-apertura.js';
import { MovimientoAnulado, MovimientoYaRevertido } from './errores.js';
import { OrigenDelMovimientoNoCoincide } from './errores-de-origen.js';
import { ligarNotaDeCredito } from './ligadura-de-cheque-de-apertura.js';
import { Movimiento } from './movimiento.js';
import type { PropiedadesDeMovimiento } from './propiedades-de-movimiento.js';

const ORIGEN = { modulo: 'cuentas-por-pagar', documentoId: '00000000-0000-4000-8000-0000000000bb' };
const DATOS = { origen: ORIGEN, conceptoId: 'pago-a-proveedores', primerDia: '2026-01-01' };

const pago = (cambios: Partial<PropiedadesDeMovimiento> = {}): Movimiento =>
  Movimiento.reconstruir({
    id: Identificador.desde('00000000-0000-4000-8000-000000000010'),
    empresaId: Identificador.desde('00000000-0000-4000-8000-0000000000aa'),
    cuentaBancariaId: '00000000-0000-4000-8000-000000000001',
    tipo: 'debito',
    fecha: '2026-02-15',
    monto: '50.00',
    saldoInicial: false,
    referencia: null,
    beneficiario: 'Proveedor Uno',
    observaciones: null,
    terceroId: null,
    conceptoId: 'sin-clasificar',
    interesBruto: null,
    isrRetenido: null,
    isrConstanciaEnQuetzales: null,
    anuladoEn: null,
    motivoDeAnulacion: null,
    transferenciaId: null,
    revertidoEn: null,
    motivoDeReversion: null,
    revierteAId: null,
    numero: 1,
    anioDeNumero: 0,
    moduloDeOrigen: null,
    documentoDeOrigenId: null,
    esRetiroDeEfectivo: false,
    parteDeApertura: null,
    saldoInicialId: null,
    paraAbonoEnCuenta: false,
    moneda: 'GTQ',
    tipoDeCambio: '1',
    montoEnQuetzales: '50.00',
    fechaDelTipoDeCambio: null,
    ...cambios,
  });

describe('ligar un pago sustituto', () => {
  it.each(['debito', 'cheque'] as const)('un %s posterior al corte se liga sin tocar monto ni fecha', (tipo) => {
    const movimiento = pago({ tipo });

    movimiento.ligarPagoSustituto(DATOS);

    expect(movimiento.instantanea()).toMatchObject({
      moduloDeOrigen: ORIGEN.modulo,
      documentoDeOrigenId: ORIGEN.documentoId,
      conceptoId: 'pago-a-proveedores',
      monto: '50.00',
      fecha: '2026-02-15',
    });
  });

  it('el mismo día de inicio sirve; el día anterior (el corte), no', () => {
    expect(() => pago({ fecha: '2026-01-01' }).ligarPagoSustituto(DATOS)).not.toThrow();
    expect(() => pago({ fecha: '2025-12-31' }).ligarPagoSustituto(DATOS)).toThrow(PagoSustitutoNoLigable);
  });

  it('uno con origen se rechaza con su propio error', () => {
    const conOrigen = pago({ moduloDeOrigen: 'caja-chica', documentoDeOrigenId: 'x' });

    expect(() => conOrigen.ligarPagoSustituto(DATOS)).toThrow(PagoSustitutoConOrigen);
  });

  it.each([
    ['un crédito', { tipo: 'credito' as const }],
    ['una partida de apertura', { parteDeApertura: 'cheque_posfechado' as const }],
    ['un saldo inicial', { saldoInicial: true }],
    ['uno anulado', { anuladoEn: new Date() }],
    ['uno revertido', { revertidoEn: new Date() }],
    ['un inverso', { revierteAId: '00000000-0000-4000-8000-000000000099' }],
    ['una nota de transferencia', { transferenciaId: '00000000-0000-4000-8000-000000000098' }],
  ])('%s no se liga', (_nombre, cambios) => {
    expect(() => pago(cambios).ligarPagoSustituto(DATOS)).toThrow(PagoSustitutoNoLigable);
  });
});

describe('desligar un pago sustituto', () => {
  const ligado = (cambios: Partial<PropiedadesDeMovimiento> = {}) =>
    pago({ moduloDeOrigen: ORIGEN.modulo, documentoDeOrigenId: ORIGEN.documentoId, ...cambios });

  it('quita el origen y pone el concepto dado', () => {
    const movimiento = ligado();

    movimiento.desligarPagoSustituto(ORIGEN, 'sin-clasificar');

    expect(movimiento.instantanea()).toMatchObject({
      moduloDeOrigen: null,
      documentoDeOrigenId: null,
      conceptoId: 'sin-clasificar',
    });
  });

  it('de otro documento, de otro módulo o suelto se rechaza', () => {
    const otro = { ...ORIGEN, documentoId: '00000000-0000-4000-8000-0000000000cc' };

    expect(() => ligado().desligarPagoSustituto(otro, 'x')).toThrow(OrigenDelMovimientoNoCoincide);
    expect(() => ligado().desligarPagoSustituto({ ...ORIGEN, modulo: 'otro' }, 'x')).toThrow(
      OrigenDelMovimientoNoCoincide,
    );
    expect(() => pago().desligarPagoSustituto(ORIGEN, 'x')).toThrow(OrigenDelMovimientoNoCoincide);
  });

  it('uno anulado o revertido no se desliga', () => {
    expect(() => ligado({ anuladoEn: new Date() }).desligarPagoSustituto(ORIGEN, 'x')).toThrow(MovimientoAnulado);
    expect(() => ligado({ revertidoEn: new Date() }).desligarPagoSustituto(ORIGEN, 'x')).toThrow(MovimientoYaRevertido);
  });

  it('un posfechado ligado de la carga inicial no se desliga como sustituto', () => {
    const posfechado = ligado({ tipo: 'cheque', parteDeApertura: 'cheque_posfechado' });

    expect(() => posfechado.desligarPagoSustituto(ORIGEN, 'x')).toThrow(OrigenDelMovimientoNoCoincide);
  });
});

describe('desligar un posfechado de apertura', () => {
  const origenDe = { moduloDeOrigen: ORIGEN.modulo, documentoDeOrigenId: ORIGEN.documentoId };

  it('un pago normal de otro módulo (sin parte de apertura) no se desliga como posfechado', () => {
    const normal = pago({ tipo: 'cheque', ...origenDe });

    expect(() => normal.desligarChequeDeApertura(ORIGEN, 'x')).toThrow(OrigenDelMovimientoNoCoincide);
    expect(normal.instantanea()).toMatchObject({ moduloDeOrigen: ORIGEN.modulo, conceptoId: 'sin-clasificar' });
  });

  it('el posfechado ligado sí se desliga', () => {
    const posfechado = pago({ tipo: 'cheque', parteDeApertura: 'cheque_posfechado', ...origenDe });

    posfechado.desligarChequeDeApertura(ORIGEN, 'sin-clasificar');

    expect(posfechado.instantanea()).toMatchObject({ moduloDeOrigen: null, documentoDeOrigenId: null });
  });
});

describe('ligar una nota de crédito al origen', () => {
  const ORIGEN_DE_CAJA = { modulo: 'cuentas-por-cobrar', documentoId: '00000000-0000-4000-8000-0000000000cc' };

  it('una nota de crédito suelta y vigente toma el origen y el concepto sin cambiar el monto', () => {
    const nota = pago({ tipo: 'credito' });

    const ligada = ligarNotaDeCredito(nota.instantanea(), { origen: ORIGEN_DE_CAJA, conceptoId: 'deposito' });

    expect(ligada).toMatchObject({
      moduloDeOrigen: 'cuentas-por-cobrar',
      documentoDeOrigenId: ORIGEN_DE_CAJA.documentoId,
      conceptoId: 'deposito',
      monto: '50.00',
    });
  });

  it('no se liga si ya tiene origen', () => {
    const nota = pago({ tipo: 'credito', moduloDeOrigen: 'cuentas-por-pagar', documentoDeOrigenId: 'x' });

    expect(() => ligarNotaDeCredito(nota.instantanea(), { origen: ORIGEN_DE_CAJA, conceptoId: 'deposito' })).toThrow(
      PagoSustitutoConOrigen,
    );
  });

  it.each([
    { tipo: 'debito' },
    { saldoInicial: true },
    { transferenciaId: 't1' },
    { anuladoEn: new Date('2026-03-01') },
    { revertidoEn: new Date('2026-03-01') },
    { revierteAId: 'o1' },
  ] as Partial<PropiedadesDeMovimiento>[])('rechaza lo que no es un crédito suelto y vigente (%o)', (cambios) => {
    expect(() =>
      ligarNotaDeCredito(pago({ tipo: 'credito', ...cambios }).instantanea(), {
        origen: ORIGEN_DE_CAJA,
        conceptoId: 'deposito',
      }),
    ).toThrow(NotaDeCreditoNoLigable);
  });
});
