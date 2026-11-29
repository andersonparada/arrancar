import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ChequeDeApertura } from '../../servicios/tipos-de-pagos';
import {
  avisosDelChequeDeApertura,
  chequeElegido,
  diferenciaConElCheque,
  errorDelChequeDeApertura,
  estadoDelPanelDeCheques,
  opcionesDeChequesDeApertura,
  textoDeLaSumaConElCheque,
  textoDelChequeDeApertura,
} from './cheques-de-apertura';
import { cargoDeEjemplo, datosDeEjemplo, edicionDeEjemplo } from './ejemplos-de-pago';
import { erroresDelPago } from './errores-del-pago';
import { resumenDelPago, textoDelBoton } from './resumen-del-pago';
import { solicitudDePago } from './edicion-de-pago';
import { ayudaDeLaFecha } from './fechas-del-pago';

beforeEach(() => setActivePinia(createPinia()));

const cheque = (cambios: Partial<ChequeDeApertura> = {}): ChequeDeApertura => ({
  movimientoId: 'm1',
  cuentaBancariaId: 'cb1',
  cuentaBancariaNombre: 'Banrural',
  fecha: '2026-12-20',
  numero: 1523,
  beneficiario: 'Agropecuaria La Esperanza, S.A.',
  monto: '600.00',
  delMismoNombre: true,
  ...cambios,
});
const inicial = cargoDeEjemplo('i', { origen: 'saldo_inicial', saldo: '600.00', fechaDeEmision: '2025-12-01' });
const libro = cargoDeEjemplo('a');
const hoy = '2026-11-29';

describe('cheque de apertura: lista y elección', () => {
  it('se lee con número, cuenta, fecha, monto y beneficiario', () => {
    expect(textoDelChequeDeApertura(cheque())).toBe(
      'Cheque 1523 · Banrural · 20/12/2026 · Q 600.00 · a nombre de Agropecuaria La Esperanza, S.A.',
    );
    expect(textoDelChequeDeApertura(cheque({ numero: null, beneficiario: null }))).toContain(
      'Cheque sin número · Banrural',
    );
  });

  it('las opciones respetan el orden del servidor (los del nombre primero) y pueden traer «no sé cuál»', () => {
    const lista = [cheque({ movimientoId: 'z' }), cheque({ movimientoId: 'a', delMismoNombre: false })];
    expect(opcionesDeChequesDeApertura(lista).map(({ valor }) => valor)).toEqual(['z', 'a']);
    expect(opcionesDeChequesDeApertura(lista, 'Ninguno').map(({ valor }) => valor)).toEqual(['', 'z', 'a']);
  });

  it('solo la forma «Cheque de apertura» tiene cheque elegido', () => {
    const lista = [cheque()];
    expect(chequeElegido(edicionDeEjemplo({ forma: 'cheque_de_apertura', movimientoId: 'm1' }), lista)).toBe(lista[0]);
    expect(chequeElegido(edicionDeEjemplo({ forma: 'cheque_de_apertura', movimientoId: 'x' }), lista)).toBeNull();
    expect(chequeElegido(edicionDeEjemplo({ forma: 'nota_ligada', movimientoId: 'm1' }), lista)).toBeNull();
  });
});

describe('cheque de apertura: el monto es el del cheque', () => {
  it('dice cuánto falta o sobra', () => {
    expect(diferenciaConElCheque(60000, cheque())).toBe(0);
    expect(textoDeLaSumaConElCheque(60000, cheque())).toMatch(/exactamente/);
    expect(textoDeLaSumaConElCheque(50000, cheque())).toBe('Faltan Q 100.00 para igualar el cheque.');
    expect(textoDeLaSumaConElCheque(70050, cheque())).toBe('Sobran Q 100.50 para igualar el cheque.');
  });

  it('sin cheque pide escogerlo; con otro monto dice cómo corregirlo; exacto no tiene error', () => {
    expect(errorDelChequeDeApertura(null, 60000)).toMatch(/Escoja el cheque posfechado/);
    expect(errorDelChequeDeApertura(cheque(), 59999)).toMatch(/faltan Q.0\.01 en los documentos/);
    expect(errorDelChequeDeApertura(cheque(), 60001)).toMatch(/sobran Q.0\.01 en los documentos/);
    expect(errorDelChequeDeApertura(cheque(), 60000)).toBeNull();
  });

  it('antes de enviar valida el cheque y la suma, sin pedir fecha ni referencia', () => {
    const datos = datosDeEjemplo([inicial]);
    const edicion = edicionDeEjemplo({ forma: 'cheque_de_apertura', movimientoId: 'm1', montos: { i: '600.00' } });
    const contexto = { datos, notas: [], cheques: [cheque()], hoy };

    expect(erroresDelPago(edicion, contexto)).toEqual({});
    expect(erroresDelPago({ ...edicion, montos: { i: '500.00' } }, contexto).movimientoId).toMatch(/faltan/);
    expect(erroresDelPago({ ...edicion, movimientoId: '' }, contexto).movimientoId).toMatch(/Escoja el cheque/);
  });
});

describe('cheque de apertura: avisos y textos', () => {
  it('avisa si el cheque es de otro nombre y cómo queda según su fecha', () => {
    const futuro = avisosDelChequeDeApertura(cheque({ delMismoNombre: false, beneficiario: 'Ana López' }), 'Agro', hoy);
    expect(futuro[0]).toMatch(/a nombre de Ana López, no de Agro/);
    expect(futuro.some((a) => a.includes('comprometidos hasta esa fecha'))).toBe(true);
    const pasado = avisosDelChequeDeApertura(cheque({ fecha: '2026-11-01' }), 'Agro', hoy);
    expect(pasado[0]).toMatch(/que ya pasó: los documentos quedan pagados/);
    expect(avisosDelChequeDeApertura(null, 'Agro', hoy)).toEqual([]);
  });

  it('el resumen dice que se liga el cheque, con su fecha, y que queda posfechado', () => {
    const datos = datosDeEjemplo([inicial]);
    const edicion = edicionDeEjemplo({ forma: 'cheque_de_apertura', movimientoId: 'm1', montos: { i: '600.00' } });
    const texto = resumenDelPago(edicion, { datos, nota: null, cheque: cheque(), hoy });
    expect(texto).toContain('Se ligará el cheque de apertura 1523 que ya está en Bancos');
    expect(texto).toContain('por Q 600.00, fecha 20/12/2026');
    expect(texto).toContain('posfechado');
    expect(texto).not.toContain('retención');
    expect(textoDelBoton('cheque_de_apertura')).toBe('Ligar el cheque');
  });

  it('la fecha no se elige', () => {
    const datos = datosDeEjemplo([inicial]);
    const edicion = edicionDeEjemplo({ forma: 'cheque_de_apertura' });
    expect(ayudaDeLaFecha(edicion, { datos, lineas: [] })).toMatch(/la del cheque elegido/);
  });
});

describe('cheque de apertura: lo que se manda', () => {
  it('manda el cheque y las líneas, sin fecha, referencia, ni diferencias', () => {
    const datos = datosDeEjemplo([inicial, libro]);
    const edicion = edicionDeEjemplo({
      forma: 'cheque_de_apertura',
      movimientoId: 'm1',
      montos: { i: '600.00', a: '100.00' },
      referencia: 'X',
      observaciones: 'Pago de enero',
    });
    expect(solicitudDePago(edicion, datos)).toEqual({
      forma: 'cheque_de_apertura',
      movimientoId: 'm1',
      proveedorId: 'p1',
      observaciones: 'Pago de enero',
      aplicaciones: [{ cargoId: 'i', monto: '600.00' }],
    });
  });

  it('la cuenta de apertura manda el cheque referido solo si lo eligieron', () => {
    const datos = datosDeEjemplo([inicial]);
    const base = { forma: 'cuenta_de_apertura' as const, montos: { i: '600.00' }, motivo: 'Ya estaba pagado' };
    expect(solicitudDePago(edicionDeEjemplo({ ...base, chequeReferidoId: 'm9' }), datos)).toMatchObject({
      chequeDeAperturaReferidoId: 'm9',
    });
    expect('chequeDeAperturaReferidoId' in solicitudDePago(edicionDeEjemplo(base), datos)).toBe(false);
  });
});

describe('estadoDelPanelDeCheques', () => {
  it('un fallo de carga no se confunde con la lista vacía', () => {
    expect(estadoDelPanelDeCheques(false, 'Sin conexión', 0)).toBe('error');
    expect(estadoDelPanelDeCheques(false, '', 0)).toBe('vacio');
  });

  it('mientras carga dice que carga y con datos muestra la lista', () => {
    expect(estadoDelPanelDeCheques(true, '', 0)).toBe('cargando');
    expect(estadoDelPanelDeCheques(false, '', 2)).toBe('lista');
  });
});
