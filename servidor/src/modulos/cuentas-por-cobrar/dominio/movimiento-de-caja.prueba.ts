import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  ConceptoNoCorresponde,
  DepositoSinBoleta,
  MedioNoPermitidoEnCaja,
  MovimientoInvalido,
  MovimientoNoSeAnula,
  MovimientoSinComprobante,
  MovimientoSinTransito,
  MovimientoYaAnulado,
  MovimientoYaConfirmado,
} from './errores-de-movimientos.js';
import { MovimientoDeCaja, type DatosParaRegistrarMovimiento } from './movimiento-de-caja.js';
import { centavosDelMonto, exigeSegundaPersona, superaElTope } from './reglas-de-movimientos.js';

const registrar = (cambios: Partial<DatosParaRegistrarMovimiento> = {}) =>
  MovimientoDeCaja.registrar({
    empresaId: Identificador.nuevo<'Empresa'>(),
    turnoId: 'turno',
    cajaId: 'caja',
    numero: 1,
    anioDeNumero: 2026,
    tipo: 'ingreso',
    autorizacionId: null,
    medioId: 'medio',
    montoEnCentavos: 5000,
    conceptoId: 'concepto',
    descripcion: null,
    referencia: null,
    fotoArchivoId: null,
    movimientoRelacionadoId: null,
    claveDeIdempotencia: null,
    claseDelMedio: 'efectivo',
    tipoDelConcepto: 'ingreso',
    topeDeGastoEnCentavos: 0,
    ...cambios,
  });

const gasto = (cambios: Partial<DatosParaRegistrarMovimiento> = {}) =>
  registrar({ tipo: 'gasto', tipoDelConcepto: 'gasto', ...cambios });

describe('MovimientoDeCaja: lo que cada tipo exige', () => {
  it('un ingreso nace vigente y sin confirmación', () => {
    expect(registrar().instantanea()).toMatchObject({
      estado: 'vigente',
      confirmacion: 'no_aplica',
      montoEnCentavos: 5000,
    });
  });

  it('el monto es mayor que cero y cabe en la caja', () => {
    for (const montoEnCentavos of [0, -5, 1.5, 100_000_000_000_000]) {
      expect(() => registrar({ montoEnCentavos }), String(montoEnCentavos)).toThrow(MovimientoInvalido);
    }
  });

  it('el ingreso y el gasto llevan concepto de su tipo; los demás no llevan', () => {
    expect(() => registrar({ conceptoId: null })).toThrow(MovimientoInvalido);
    expect(() => registrar({ tipoDelConcepto: 'gasto' })).toThrow(ConceptoNoCorresponde);
    expect(() => registrar({ tipo: 'retiro' })).toThrow(ConceptoNoCorresponde);
    expect(() => registrar({ tipo: 'retiro', conceptoId: null, tipoDelConcepto: null })).not.toThrow();
  });

  it('el efectivo y el cheque salen de la caja; la tarjeta no es un medio de caja', () => {
    expect(() => registrar({ claseDelMedio: 'otro' })).toThrow(MedioNoPermitidoEnCaja);
    expect(() => gasto({ claseDelMedio: 'cheque' })).toThrow(MedioNoPermitidoEnCaja);
    expect(() =>
      registrar({ tipo: 'deposito', conceptoId: null, claseDelMedio: 'cheque', fotoArchivoId: 'boleta' }),
    ).not.toThrow();
  });

  it('el depósito exige la foto de la boleta del banco', () => {
    const deposito = (fotoArchivoId: string | null) =>
      registrar({ tipo: 'deposito', conceptoId: null, tipoDelConcepto: null, fotoArchivoId });

    expect(() => deposito(null)).toThrow(DepositoSinBoleta);
    expect(() => deposito('boleta')).not.toThrow();
  });

  it('recorta los textos y rechaza los demasiado largos', () => {
    expect(registrar({ descripcion: '  Cambio  ' }).instantanea().descripcion).toBe('Cambio');
    expect(() => registrar({ descripcion: 'x'.repeat(201) })).toThrow(MovimientoInvalido);
    expect(() => registrar({ referencia: 'x'.repeat(61) })).toThrow(MovimientoInvalido);
  });
});

describe('MovimientoDeCaja: el tope de gasto (§5.5)', () => {
  it('sobre el tope el gasto y la compra exigen la foto del comprobante', () => {
    expect(() => gasto({ topeDeGastoEnCentavos: 4999 })).toThrow(MovimientoSinComprobante);
    expect(() => gasto({ topeDeGastoEnCentavos: 4999, fotoArchivoId: 'foto' })).not.toThrow();
    expect(() => gasto({ topeDeGastoEnCentavos: 5000 })).not.toThrow();
  });

  it('con el tope en cero todo gasto lleva comprobante y segunda persona; el retiro, siempre segunda persona', () => {
    expect(superaElTope('gasto', 1, 0)).toBe(true);
    expect(superaElTope('ingreso', 1, 0)).toBe(false);
    expect(exigeSegundaPersona('retiro', 1, 1_000_000)).toBe(true);
    expect(exigeSegundaPersona('gasto', 5000, 5000)).toBe(false);
    expect(exigeSegundaPersona('compra_de_inventario', 5001, 5000)).toBe(true);
    expect(exigeSegundaPersona('deposito', 5001, 0)).toBe(false);
  });

  it('lee el monto como texto con a lo sumo dos decimales', () => {
    expect(centavosDelMonto('150.5')).toBe(15050);
    expect(() => centavosDelMonto('1.234')).toThrow(MovimientoInvalido);
    expect(() => centavosDelMonto('-1')).toThrow(MovimientoInvalido);
  });
});

describe('MovimientoDeCaja: en tránsito, confirmar, rechazar y anular', () => {
  const traslado = () => registrar({ tipo: 'traslado', conceptoId: null, tipoDelConcepto: null });

  it('un traslado o un depósito nace en tránsito y se confirma una sola vez', () => {
    const movimiento = traslado();
    expect(movimiento.estaEnTransito).toBe(true);

    movimiento.confirmar('otra-persona');

    expect(movimiento.instantanea()).toMatchObject({ confirmacion: 'confirmado', confirmadoPor: 'otra-persona' });
    expect(() => movimiento.confirmar('x')).toThrow(MovimientoYaConfirmado);
    expect(() => movimiento.rechazar('x')).toThrow(MovimientoYaConfirmado);
  });

  it('un depósito se confirma con su nota de Bancos y queda ligado a ella (VCJ-10)', () => {
    const deposito = registrar({ tipo: 'deposito', conceptoId: null, tipoDelConcepto: null, fotoArchivoId: 'boleta' });

    deposito.confirmarConNotaDeBancos('otra-persona', 'nota-1');

    expect(deposito.instantanea()).toMatchObject({ confirmacion: 'confirmado', movimientoDeBancoId: 'nota-1' });
    expect(() => deposito.confirmarConNotaDeBancos('x', 'nota-2')).toThrow(MovimientoYaConfirmado);
  });

  it('solo un depósito se liga a una nota de Bancos', () => {
    expect(() => traslado().confirmarConNotaDeBancos('x', 'nota-1')).toThrow(MovimientoSinTransito);
  });

  it('un movimiento que no es de tránsito no se confirma ni se rechaza', () => {
    expect(() => registrar().confirmar('x')).toThrow(MovimientoSinTransito);
  });

  it('un depósito o traslado no se anula: se rechaza', () => {
    expect(() => traslado().anular()).toThrow(MovimientoNoSeAnula);
  });

  it('un ingreso se anula una vez, y lo que nació de otro movimiento no se anula por separado', () => {
    const movimiento = registrar();
    movimiento.anular();
    expect(movimiento.instantanea().estado).toBe('anulada');
    expect(() => movimiento.anular()).toThrow(MovimientoYaAnulado);
    expect(() => registrar({ movimientoRelacionadoId: 'origen' }).anular()).toThrow(MovimientoNoSeAnula);
  });

  it('la devolución que nace de una anulación no se anula desde Caja', () => {
    const devolucion = registrar({ tipo: 'devolucion', conceptoId: null, tipoDelConcepto: null });

    expect(() => devolucion.anular()).toThrow(/nació al anular una venta o un recibo/);
    expect(devolucion.instantanea().estado).toBe('vigente');
  });

  it('la compra de inventario se corrige desde Inventarios', () => {
    const compra = registrar({
      tipo: 'compra_de_inventario',
      conceptoId: null,
      tipoDelConcepto: null,
      fotoArchivoId: 'f',
    });
    expect(() => compra.anular()).toThrow(MovimientoNoSeAnula);
  });
});
