import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PropuestaDeCompensacion } from '../../servicios/tipos-de-compensaciones';
import {
  edicionInicial,
  igualar,
  renglonesDelLado,
  resumenDeLados,
  resumenParaConfirmar,
  solicitudDeCompensacion,
} from './edicion-de-compensacion';
import { claveDelMonto, erroresDeCompensacion } from './errores-de-compensacion';

const cobrar = (cargoId: string, saldo: string, propuesto: string) => ({
  ...{ cargoId, etiqueta: cargoId, saldo, propuesto, disponible: saldo },
  ...{ clase: 'cobro' as const, fechaEmision: '2027-02-01', vencimiento: null, retencionSinDescontar: '0.00' },
});

const pagar = (cargoId: string, saldo: string, propuesto: string) => ({
  ...{ cargoId, etiqueta: cargoId, saldo, propuesto, autorizado: true },
  ...{ fechaEmision: '2027-02-02', vencimiento: '2027-03-02', preguntarRetencion: false },
});

const propuesta: PropuestaDeCompensacion = {
  clienteId: 'c',
  proveedorId: 'p',
  nombre: 'Don Luis',
  total: '150.00',
  porCobrar: [cobrar('v1', '100.00', '100.00'), cobrar('v2', '80.00', '50.00')],
  porPagar: [pagar('f1', '150.00', '150.00'), { ...pagar('f2', '40.00', '0.00'), autorizado: false }],
};

const HOY = '2027-02-20';
const llena = () => ({ ...edicionInicial(propuesta), referenciaDelAcuerdo: 'Acuerdo 1' });

beforeEach(() => setActivePinia(createPinia()));

describe('nueva compensación', () => {
  it('empieza con lo que propone el servidor y cuadra los dos lados', () => {
    const resumen = resumenDeLados(propuesta, llena());
    expect(resumen).toMatchObject({ meDeben: 15000, lesDebo: 15000, compensado: 15000 });
    expect(resumen).toMatchObject({ quedaPorCobrar: 3000, quedaPorPagar: 4000 });
    expect(erroresDeCompensacion(propuesta, llena(), HOY)).toEqual({});
  });

  it('dice la diferencia y que se compensa nada mientras no cuadre', () => {
    const edicion = { ...llena(), porCobrar: { v1: '100' } };
    expect(resumenDeLados(propuesta, edicion).compensado).toBeNull();
    expect(erroresDeCompensacion(propuesta, edicion, HOY).porPagar).toMatch(/diferencia/);
  });

  it('iguala al lado menor quitando de lo más nuevo', () => {
    const edicion = igualar(propuesta, { ...llena(), porPagar: { f1: '120.00' } });
    expect(edicion.porCobrar).toEqual({ v1: '100.00', v2: '20.00' });
    expect(edicion.porPagar).toEqual({ f1: '120.00' });
  });

  it('no deja pasar del saldo ni elegir lo que falta autorizar', () => {
    const edicion = { ...llena(), porPagar: { f1: '150.00', f2: '1.00' } };
    expect(erroresDeCompensacion(propuesta, edicion, HOY)[claveDelMonto('porPagar', 'f2')]).toBeDefined();
    expect(renglonesDelLado(propuesta, 'porPagar')[1]?.apagado).toBe('Falta autorizar.');
  });

  it('pide el papel, el respaldo con su número y el motivo de otro mes', () => {
    const edicion = { ...llena(), referenciaDelAcuerdo: ' ', tipoDeRespaldo: 'escritura_publica' as const };
    const errores = erroresDeCompensacion(propuesta, { ...edicion, fecha: '2027-01-31' }, HOY);
    expect(Object.keys(errores).sort()).toEqual([
      'fechaDeRespaldo',
      'motivoDeLaFecha',
      'numeroDeRespaldo',
      'referenciaDelAcuerdo',
    ]);
  });

  it('no junta facturas con ventas sin factura', () => {
    const mixta = {
      ...propuesta,
      porCobrar: [propuesta.porCobrar[0]!, { ...propuesta.porCobrar[1]!, clase: 'pago_de_control' as const }],
    };
    expect(erroresDeCompensacion(mixta, llena(), HOY).porPagar).toMatch(/sin factura/);
  });

  it('envía solo lo escrito y los montos con dos decimales', () => {
    const solicitud = solicitudDeCompensacion(propuesta, { ...llena(), numeroDeRespaldo: 'sobra' }, 'clave');
    expect(solicitud).toMatchObject({ clienteId: 'c', proveedorId: 'p', claveDeIdempotencia: 'clave' });
    expect(solicitud.numeroDeRespaldo).toBeUndefined();
    expect(solicitud.porCobrar).toEqual([
      { cargoId: 'v1', monto: '100.00' },
      { cargoId: 'v2', monto: '50.00' },
    ]);
    const texto = resumenParaConfirmar('Don Luis', resumenDeLados(propuesta, llena()), 'liquidacion_firmada');
    expect(texto).toContain('No entra ni sale dinero');
  });
});
