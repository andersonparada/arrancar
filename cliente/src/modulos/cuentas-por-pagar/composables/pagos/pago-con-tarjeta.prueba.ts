import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CuentaParaPagar, MediosDePago } from '../../servicios/tipos-de-pagos';
import { TEXTOS_DE_PAGO_CON_TARJETA } from '../../textos-de-tarjeta';
import { avisosDelPago } from './avisos-del-pago';
import { lineasDelPago, solicitudDePago } from './edicion-de-pago';
import { cargoDeEjemplo, datosDeEjemplo, edicionDeEjemplo } from './ejemplos-de-pago';
import { erroresDelPago } from './errores-del-pago';
import { errorDeLaFecha, fechaMaximaDelPago } from './fechas-del-pago';
import { retencionDeLaVista } from './vista-del-pago';
import {
  formasDisponibles,
  opcionesDeChequeras,
  opcionesDeCuentas,
  opcionesDeCuentasParaNotas,
  opcionesDeTarjetas,
} from './opciones-del-pago';
import { resumenDelPago, textoDelBoton } from './resumen-del-pago';

const hoy = '2026-11-15';
const cuentaDeBanco: CuentaParaPagar = {
  cuentaBancariaId: 'cb1',
  nombre: 'Monetaria Banrural',
  moneda: 'GTQ',
  bancoNombre: 'Banrural',
  numero: '123',
  saldoCentavos: 500000,
  chequeras: [],
  tipo: 'monetaria',
};
const tarjeta = (id: string, nombre: string, extra: Partial<CuentaParaPagar> = {}): CuentaParaPagar => ({
  ...cuentaDeBanco,
  cuentaBancariaId: id,
  nombre,
  tipo: 'tarjeta_de_credito',
  saldoPorPagarCentavos: 120000,
  limiteDeCreditoCentavos: 500000,
  ...extra,
});
const medios = (cuentas: CuentaParaPagar[]): MediosDePago => ({ cuentas });

beforeEach(() => setActivePinia(createPinia()));

describe('tarjeta como forma de pago', () => {
  it('la pestaña exige su propio permiso, aparte del de emitir', () => {
    const soloEmitir = (permiso: string) => permiso === 'cuentas-por-pagar.pagos.emitir';
    const soloTarjeta = (permiso: string) => permiso === 'cuentas-por-pagar.pagos.pagar-con-tarjeta';
    expect(formasDisponibles(soloEmitir, null)).not.toContain('tarjeta');
    expect(formasDisponibles(soloTarjeta, null)).toEqual(['tarjeta']);
  });

  it('las tarjetas salen en su selector por nombre, con lo que se debe y el disponible', () => {
    const lista = medios([tarjeta('t2', 'Visa Zeta'), cuentaDeBanco, tarjeta('t1', 'Amex Agro')]);
    expect(opcionesDeTarjetas(lista).map(({ texto }) => texto)).toEqual([
      `Amex Agro · por pagar ${formatearMonto('1200')} · disponible ${formatearMonto('3800')}`,
      `Visa Zeta · por pagar ${formatearMonto('1200')} · disponible ${formatearMonto('3800')}`,
    ]);
  });

  it('sin límite no inventa un disponible', () => {
    const lista = medios([tarjeta('t1', 'Visa', { limiteDeCreditoCentavos: null })]);
    expect(opcionesDeTarjetas(lista)[0]!.texto).toBe(`Visa · por pagar ${formatearMonto('1200')}`);
  });

  it('las cuentas, chequeras y filtros de notas nunca ofrecen una tarjeta', () => {
    const lista = medios([tarjeta('t1', 'Visa'), cuentaDeBanco]);
    expect(opcionesDeCuentas(lista).map(({ valor }) => valor)).toEqual(['cb1']);
    expect(opcionesDeChequeras(lista)).toEqual([]);
    expect(opcionesDeCuentasParaNotas(lista, []).map(({ valor }) => valor)).toEqual(['cb1']);
  });
});

describe('solicitud, resumen y errores de la tarjeta', () => {
  const datos = datosDeEjemplo([cargoDeEjemplo('a')]);
  const edicion = () => edicionDeEjemplo({ forma: 'tarjeta', medio: 't1', montos: { a: '100.00' } });

  it('manda la tarjeta como cuenta, sin chequera ni condiciones del cheque', () => {
    const solicitud = solicitudDePago(edicion(), datos);
    expect(solicitud).toMatchObject({ forma: 'tarjeta', cuentaBancariaId: 't1' });
    expect(solicitud).not.toHaveProperty('chequeraId');
    expect(solicitud).not.toHaveProperty('noNegociable');
  });

  it('el resumen dice que se carga a la tarjeta y que no descuenta retenciones', () => {
    const conRetencion = datosDeEjemplo([cargoDeEjemplo('a', { retencionPorDescontar: '15.00' })]);
    const resumen = resumenDelPago(edicion(), { datos: conRetencion, nota: null, hoy });
    expect(resumen).toMatch(/cargo en la tarjeta de crédito/);
    expect(resumen).toMatch(/No descuenta retenciones aparte/);
    expect(resumen).toMatch(/antes de registrar/);
    expect(resumen).not.toMatch(/Descuenta Q/);
    expect(resumen).not.toMatch(/Beneficiario/);
    expect(textoDelBoton('tarjeta')).toBe('Registrar el pago con tarjeta');
  });

  it('sin tarjeta elegida dice cómo corregirlo', () => {
    const sinMedio = { ...edicion(), medio: '' };
    const errores = erroresDelPago(sinMedio, {
      datos,
      lineas: lineasDelPago(sinMedio, datos),
      hoy,
      nota: null,
      notas: [],
    } as unknown as Parameters<typeof erroresDelPago>[1]);
    expect(errores.medio).toBe('Escoja la tarjeta con la que se hizo la compra.');
  });

  it('la fecha del consumo no puede ser futura', () => {
    expect(fechaMaximaDelPago('tarjeta', hoy)).toBe(hoy);
    const futura = { ...edicion(), fecha: '2026-11-20' };
    const contexto = { hoy, datos, lineas: lineasDelPago(futura, datos), nota: null };
    expect(errorDeLaFecha(futura, contexto)).toMatch(/no puede llevar una fecha futura/);
  });
});

describe('avisos de la tarjeta', () => {
  const conRetencion = cargoDeEjemplo('r', { retencionPorDescontar: '15.00', constanciasPendientes: 1 });
  const avisosDe = (cargo: ReturnType<typeof cargoDeEjemplo>, forma: 'tarjeta' | 'cheque') => {
    const datos = datosDeEjemplo([cargo]);
    const edicion = edicionDeEjemplo({ forma, montos: { [cargo.id]: '100.00' } });
    return avisosDelPago({ edicion, datos, lineas: lineasDelPago(edicion, datos), hoy, nota: null });
  };

  it('con retención avisa una sola vez que la operadora la practica', () => {
    const avisos = avisosDe(conRetencion, 'tarjeta');
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatch(/será Q\s?100\.00 y no el total/);
    expect(avisos[0]).toMatch(/antes de registrar este pago/);
  });

  it('sin retención no avisa de ella', () => {
    expect(avisosDe(cargoDeEjemplo('x'), 'tarjeta')).toEqual([]);
  });

  it('el mismo cargo con cheque sigue avisando de la constancia', () => {
    expect(avisosDe(conRetencion, 'cheque').join(' ')).toMatch(/constancia/i);
  });

  it('el texto ya no espera cotejo (U-5) y dice que la practica la operadora', () => {
    expect(TEXTOS_DE_PAGO_CON_TARJETA.retencion.pendienteDeCotejo).toBe(false);
    expect(TEXTOS_DE_PAGO_CON_TARJETA.retencion.cita).toMatch(/20-2006/);
    expect(TEXTOS_DE_PAGO_CON_TARJETA.retencion.texto('Q1.00')).toMatch(/la practica la operadora de la tarjeta/);
  });
});

describe('retención que la pantalla anuncia', () => {
  const lineas = () => {
    const datos = datosDeEjemplo([cargoDeEjemplo('a', { retencionPorDescontar: '15.00' })]);
    return lineasDelPago(edicionDeEjemplo({ montos: { a: '100.00' } }), datos);
  };

  it('con tarjeta o apertura no dice que descuenta; con las demás formas sí', () => {
    expect(retencionDeLaVista('tarjeta', lineas())).toBe(0);
    expect(retencionDeLaVista('cuenta_de_apertura', lineas())).toBe(0);
    expect(retencionDeLaVista('cheque', lineas())).toBe(1500);
  });

  it('el aviso previo es condicional y manda a corregir antes de registrar, con el neto', () => {
    const texto = TEXTOS_DE_PAGO_CON_TARJETA.retencion.texto('Q985.00');
    expect(texto).toMatch(/^Si alguna retención es de IVA/);
    expect(texto).toMatch(/corríjala en Libro de compras antes de registrar este pago/);
    expect(texto).toMatch(/Q985\.00 y no el total/);
  });
});
