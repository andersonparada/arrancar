import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Solicitud } from '../../servicios/solicitudes.api';
import {
  avanceDeAprobaciones,
  detallesDeLaFicha,
  insigniaDeSolicitud,
  resumenDeAprobar,
  textoDeAprobada,
  tituloDeSolicitud,
} from './detalles-de-solicitud';
import { textoDelEnvio } from './textos-del-envio';

beforeEach(() => setActivePinia(createPinia()));

const base: Solicitud = {
  id: 's-1',
  numero: 7,
  anioDeNumero: 0,
  tipo: 'cheque',
  estado: 'solicitada',
  cuentaBancariaId: 'c-1',
  cuentaBancariaNombre: 'Monetaria BI',
  cuentaDestinoId: null,
  cuentaDestinoNombre: null,
  fecha: '2026-11-24',
  monto: '60000.00',
  beneficiario: 'Juan Pérez',
  conceptoNombre: 'Pago a proveedor',
  referencia: null,
  observaciones: null,
  noNegociable: true,
  paraAbonoEnCuenta: false,
  aprobacionesRequeridas: 2,
  montoEnQuetzales: '1500.00',
  acumuladoAlSolicitar: '60000.00',
  solicitadaPorNombre: 'Ana López',
  solicitadaEn: '2026-11-24T10:00:00.000Z',
  resueltaPorNombre: null,
  resueltaEn: null,
  motivo: null,
  ejecutadaEn: null,
  aprobaciones: [],
  movimientoAnulado: false,
  puedeAprobar: true,
  puedeRechazar: true,
  puedeCancelar: false,
  puedeRegistrarReferencia: false,
};

describe('título e insignia', () => {
  it('cheque y nota: a quién; transferencia: entre qué cuentas', () => {
    expect(tituloDeSolicitud(base)).toBe('Cheque a Juan Pérez');
    expect(tituloDeSolicitud({ ...base, tipo: 'nota_de_debito' })).toBe('Nota de débito a Juan Pérez');
    expect(
      tituloDeSolicitud({ ...base, tipo: 'transferencia', beneficiario: null, cuentaDestinoNombre: 'Tarjeta' }),
    ).toBe('Transferencia: Monetaria BI → Tarjeta');
  });

  it('pendiente muestra el avance; resuelta, su estado', () => {
    expect(insigniaDeSolicitud(base)).toBe('Pendiente 0 de 2');
    const una = {
      ...base,
      aprobaciones: [{ usuarioId: 'u', usuarioNombre: 'Luis', aprobadaEn: '2026-11-24T11:00:00Z' }],
    };
    expect(avanceDeAprobaciones(una)).toBe('1 de 2');
    expect(insigniaDeSolicitud({ ...base, estado: 'rechazada' })).toBe('Rechazada');
  });
});

describe('resumenDeAprobar', () => {
  it('con aprobaciones por faltar dice que todavía no se registra', () => {
    expect(resumenDeAprobar(base)).toContain('todavía no se registrará');
  });

  it('con la última aprobación dice qué se registra', () => {
    const ultima = { ...base, aprobacionesRequeridas: 1 };
    expect(resumenDeAprobar(ultima)).toContain('se emitirá el cheque');
    expect(resumenDeAprobar({ ...ultima, tipo: 'transferencia' })).toContain('referencia del banco');
  });
});

describe('moneda de la cuenta', () => {
  const enDolares = { ...base, aprobacionesRequeridas: 1, monto: '1000.00', moneda: 'USD' };

  it('el resumen de aprobar y la ficha muestran el monto en la moneda de la cuenta, no en quetzales', () => {
    expect(resumenDeAprobar(enDolares)).toMatch(/USD|US\$/);
    expect(resumenDeAprobar(enDolares)).not.toContain('Q 1,000.00');
    const monto = detallesDeLaFicha(enDolares).find((d) => d.etiqueta === 'Monto');
    expect(monto?.valor).toMatch(/USD|US\$/);
  });

  it('la ficha de una cuenta en dólares muestra el equivalente en quetzales y la de quetzales no', () => {
    const equivalente = detallesDeLaFicha({ ...enDolares, montoEnQuetzales: '7500.00' }).find(
      (d) => d.etiqueta === 'Equivalente en quetzales',
    );
    expect(equivalente?.valor).toContain('7,500.00');
    const enQuetzales = detallesDeLaFicha({ ...base, moneda: 'GTQ' });
    expect(enQuetzales.some((d) => d.etiqueta === 'Equivalente en quetzales')).toBe(false);
  });

  it('sin moneda conocida se muestra sin símbolo de quetzal y lo avisa', () => {
    expect(resumenDeAprobar(base)).toContain('60,000.00');
    expect(resumenDeAprobar(base)).not.toContain('Q');
    expect(resumenDeAprobar(base)).toContain('moneda no disponible');
  });
});

describe('textos', () => {
  it('éxito al aprobar: registrada o solo su aprobación', () => {
    expect(textoDeAprobada({ ...base, estado: 'aprobada' })).toContain('quedó registrado');
    expect(textoDeAprobada(base)).toContain('0 de 2');
  });

  it('el aviso de envío dice cuántas personas faltan', () => {
    expect(textoDelEnvio({ numero: 3, anioDeNumero: 2026, aprobacionesRequeridas: 2 })).toContain('2026-3');
    expect(textoDelEnvio({ numero: 3, anioDeNumero: 0, aprobacionesRequeridas: 1 })).toContain('una persona más');
  });

  it('la ficha incluye la historia y el movimiento anulado', () => {
    const ficha = detallesDeLaFicha({
      ...base,
      estado: 'aprobada',
      movimientoAnulado: true,
      aprobaciones: [{ usuarioId: 'u', usuarioNombre: 'Luis', aprobadaEn: '2026-11-24T11:00:00Z' }],
    });
    expect(ficha.map((d) => d.etiqueta)).toEqual(expect.arrayContaining(['Aprobó', 'Movimiento']));
  });
});

describe('referencia del banco', () => {
  it('no muestra la referencia de la solicitud como si fuera la del banco', () => {
    const ejecutada = { ...base, referencia: 'boleta 1', ejecutadaEn: '2026-11-24T15:00:00.000Z' };
    const detalle = detallesDeLaFicha(ejecutada).find((d) => d.etiqueta === 'Referencia del banco');
    expect(detalle?.valor).toMatch(/^Registrada el /);
    expect(detalle?.valor).not.toContain('boleta 1');
    expect(detallesDeLaFicha(base).some((d) => d.etiqueta === 'Referencia del banco')).toBe(false);
  });
});
