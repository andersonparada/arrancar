import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { CargoPendiente, MedioParaCobrar } from '../../servicios/tipos-de-pagos-en-caja';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';
import { textoDeLoQueAmpara } from '../cobros/recibo-de-cobro';
import { crearClaveDeIdempotencia } from './clave-de-idempotencia';
import {
  edicionInicialDePago,
  erroresDelPago,
  etiquetaDeLaReferencia,
  llevaReferencia,
  resumenDelPago,
  solicitudDePago,
} from './edicion-de-pago';
import { confirmacionDelPago, pagosDelTurno } from './textos-del-pago';

const cargo = (id: string, clase: 'formal' | 'control', saldo: string): CargoPendiente => ({
  id,
  clase,
  documento: id,
  fecha: '2026-12-01',
  vencimiento: null,
  saldo,
  vencido: false,
});
const cargos = [cargo('f', 'formal', '100.00'), cargo('c', 'control', '50.00')];
const efectivo: MedioParaCobrar = { id: 'm', nombre: 'Efectivo', medio: 'efectivo', pideReferencia: false };
const cheque: MedioParaCobrar = { id: 'q', nombre: 'Cheque', medio: 'cheque', pideReferencia: false };
const base = () => ({ ...edicionInicialDePago('t', 'm'), clienteId: 'cli' });

describe('pago en caja', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('con el monto vacío recibe lo que abona y con dos clases salen dos recibos', () => {
    const edicion = { ...base(), aplicado: { f: '100', c: '20.50' } };
    const resumen = resumenDelPago(edicion, cargos);
    expect(resumen).toMatchObject({ recibidoCentavos: 12050, abonados: 2, recibos: 2, pideClaseDelSaldo: false });
    expect(solicitudDePago(edicion, cargos, efectivo)).toEqual({
      turnoId: 't',
      clienteId: 'cli',
      medioId: 'm',
      monto: '120.50',
      aplicaciones: [
        { cargoId: 'f', monto: '100' },
        { cargoId: 'c', monto: '20.50' },
      ],
    });
  });

  it('lo que sobra va a la única clase abonada sin preguntar', () => {
    const edicion = { ...base(), monto: '150', aplicado: { f: '100' }, claseDelSaldo: 'pago_de_control' as const };
    expect(resumenDelPago(edicion, cargos).pideClaseDelSaldo).toBe(false);
    expect(solicitudDePago(edicion, cargos, efectivo)).not.toHaveProperty('claseDelSaldoAFavor');
  });

  it('con dos clases y sobrante pide de qué es', () => {
    const edicion = { ...base(), monto: '200', aplicado: { f: '100', c: '50' } };
    expect(erroresDelPago(edicion, cargos, efectivo)).toHaveProperty('claseDelSaldoAFavor');
    const elegida = { ...edicion, claseDelSaldo: 'cobro' as const };
    expect(erroresDelPago(elegida, cargos, efectivo)).toEqual({});
    expect(solicitudDePago(elegida, cargos, efectivo).claseDelSaldoAFavor).toBe('cobro');
  });

  it('un anticipo pide de qué es, su clase y la fecha del servicio', () => {
    const edicion = { ...base(), monto: '40' };
    expect(Object.keys(erroresDelPago(edicion, cargos, efectivo)).sort()).toEqual([
      'claseDelSaldoAFavor',
      'naturaleza',
    ]);
    const servicio = {
      ...edicion,
      naturaleza: 'servicio' as const,
      claseDelSaldo: 'cobro' as const,
      serieDelRecibo: 'A',
    };
    expect(Object.keys(erroresDelPago(servicio, cargos, efectivo)).sort()).toEqual(['fechaPactada', 'recibo']);
    const completo = { ...servicio, serieDelRecibo: '', fechaPactada: '2027-01-05' };
    expect(solicitudDePago(completo, cargos, efectivo).anticipo).toEqual({
      naturaleza: 'servicio',
      fechaPactadaDePrestacion: '2027-01-05',
    });
  });

  it('avisa cómo corregir: más de lo que debe, abono sobre lo recibido, cheque sin datos y sin turno', () => {
    const edicion = { ...base(), turnoId: null, monto: '10', aplicado: { f: '150' } };
    expect(Object.keys(erroresDelPago(edicion, cargos, cheque)).sort()).toEqual([
      'bancoDelCheque',
      'cargo-f',
      'monto',
      'referencia',
      'turnoId',
    ]);
    expect(erroresDelPago(base(), cargos, null)).toHaveProperty('medioId');
  });

  it('el banco solo viaja con un cheque', () => {
    const edicion = { ...base(), aplicado: { f: '10' }, referencia: '77', bancoDelCheque: 'Banrural' };
    expect(solicitudDePago(edicion, cargos, cheque)).toMatchObject({ referencia: '77', bancoDelCheque: 'Banrural' });
    expect(solicitudDePago(edicion, cargos, efectivo)).not.toHaveProperty('bancoDelCheque');
  });

  it('la clave se repite mientras no cambie lo enviado', () => {
    let numero = 0;
    const clave = crearClaveDeIdempotencia(() => `k${++numero}`);
    expect(clave.para({ a: 1 })).toBe('k1');
    expect(clave.para({ a: 1 })).toBe('k1');
    expect(clave.para({ a: 2 })).toBe('k2');
    clave.olvidar();
    expect(clave.para({ a: 2 })).toBe('k3');
  });

  it('la confirmación dice lo que va a pasar', () => {
    const resumen = resumenDelPago({ ...base(), monto: '200', aplicado: { f: '100', c: '50' } }, cargos);
    const texto = confirmacionDelPago(resumen, { cliente: 'Ana', medio: 'Efectivo' });
    expect(texto).toContain('2 documentos');
    expect(texto).toContain('a favor');
    expect(texto).toContain('dos recibos');
  });

  it('junta los dos recibos de un pago y cita la venta de control por su número', () => {
    const recibo = (cambios: Partial<ReciboDeCobro>) =>
      ({ clienteNombre: 'Ana', monto: '10.10', estado: 'vigente', grupoDePagoId: 'g', ...cambios }) as ReciboDeCobro;
    const pagos = pagosDelTurno([
      recibo({ cobroId: '1', numeroImpreso: 'RC-1' }),
      recibo({ cobroId: '2', numeroImpreso: 'RP-1' }),
    ]);
    expect(pagos).toEqual([
      { cobroId: '1', clienteNombre: 'Ana', numeros: 'RC-1 y RP-1', montoCentavos: 2020, anulado: false },
    ]);
    const linea = { tipo: 'comprobante_interno', documento: 'CV-000123', autorizacionFel: null };
    expect(textoDeLoQueAmpara(linea)).toBe('No. CV-000123');
  });
});

describe('efectivo que pide referencia', () => {
  const conReferencia: MedioParaCobrar = { ...efectivo, pideReferencia: true };
  const edicion = () => ({ ...base(), aplicado: { f: '100' } });

  it('muestra el campo con su nombre, lo exige y lo envía', () => {
    expect(llevaReferencia(conReferencia)).toBe(true);
    expect(etiquetaDeLaReferencia(conReferencia)).toBe('Número de referencia');
    expect(erroresDelPago(edicion(), cargos, conReferencia).referencia).toBe('Escriba el número de referencia.');
    const completa = { ...edicion(), referencia: 'V-12' };
    expect(erroresDelPago(completa, cargos, conReferencia)).toEqual({});
    expect(solicitudDePago(completa, cargos, conReferencia).referencia).toBe('V-12');
  });

  it('si el medio no la pide, el efectivo ni la muestra ni la envía', () => {
    expect(llevaReferencia(efectivo)).toBe(false);
    expect(solicitudDePago({ ...edicion(), referencia: 'V-12' }, cargos, efectivo)).not.toHaveProperty('referencia');
  });
});
