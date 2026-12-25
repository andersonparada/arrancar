import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { ConceptoObligatorio } from './errores-de-conceptos.js';
import { BeneficiarioObligatorio, MontoInvalido, TransferenciaALaMismaCuenta } from './errores.js';
import {
  MotivoDeSolicitudInvalido,
  ReferenciaDelBancoInvalida,
  SolicitudNoAprobada,
  SolicitudNoPendiente,
  SolicitudSinReferenciaDelBanco,
} from './errores-de-solicitudes.js';
import { Solicitud, type DatosDeSolicitud } from './solicitud.js';

const empresaId = Identificador.nuevo<'Empresa'>();
const nivel = {
  aprobacionesRequeridas: 1 as const,
  acumuladoAlSolicitar: '100.00',
  montoEnQuetzales: '100.00',
  numero: 1,
  anioDeNumero: 0,
};

const cheque = (cambios: Partial<DatosDeSolicitud> = {}): DatosDeSolicitud => ({
  tipo: 'cheque',
  cuentaBancariaId: 'cuenta-1',
  cuentaDestinoId: null,
  terceroId: null,
  chequeraId: 'chequera-1',
  fecha: '2026-11-24',
  monto: '100.00',
  beneficiario: '  Juan Pérez ',
  conceptoId: 'concepto-1',
  referencia: null,
  observaciones: null,
  noNegociable: true,
  paraAbonoEnCuenta: false,
  ...cambios,
});

describe('Solicitud.crear', () => {
  it('nace «solicitada», sin resolver, con el beneficiario recortado y el nivel congelado', () => {
    const propiedades = Solicitud.crear(empresaId, cheque(), nivel).instantanea();
    expect(propiedades).toMatchObject({
      estado: 'solicitada',
      beneficiario: 'Juan Pérez',
      aprobacionesRequeridas: 1,
      acumuladoAlSolicitar: '100.00',
      resueltaPor: null,
      movimientoId: null,
    });
  });

  it('rechaza un monto que no es mayor que cero', () => {
    expect(() => Solicitud.crear(empresaId, cheque({ monto: '0.00' }), nivel)).toThrow(MontoInvalido);
  });

  it('el cheque y la nota piden beneficiario y concepto', () => {
    expect(() => Solicitud.crear(empresaId, cheque({ beneficiario: '  ' }), nivel)).toThrow(BeneficiarioObligatorio);
    expect(() => Solicitud.crear(empresaId, cheque({ conceptoId: null }), nivel)).toThrow(ConceptoObligatorio);
  });

  it('una nota de débito no lleva chequera ni condiciones de cheque', () => {
    const nota = Solicitud.crear(
      empresaId,
      cheque({ tipo: 'nota_de_debito', chequeraId: null, noNegociable: true }),
      nivel,
    );
    expect(nota.instantanea()).toMatchObject({ noNegociable: false, paraAbonoEnCuenta: false });
  });

  it('la transferencia no lleva beneficiario y su destino es otra cuenta', () => {
    const datos = cheque({ tipo: 'transferencia', chequeraId: null, cuentaDestinoId: 'cuenta-2', conceptoId: null });
    expect(Solicitud.crear(empresaId, datos, nivel).instantanea().beneficiario).toBeNull();
    expect(() => Solicitud.crear(empresaId, { ...datos, cuentaDestinoId: 'cuenta-1' }, nivel)).toThrow(
      TransferenciaALaMismaCuenta,
    );
  });
});

const nueva = (cambios: Partial<DatosDeSolicitud> = {}) => Solicitud.crear(empresaId, cheque(cambios), nivel);
const DESTINO = { movimientoId: 'movimiento-1', transferenciaId: null };

describe('Solicitud: resolverla', () => {
  it('aprobada queda ligada a lo que se registró y a quien la resolvió', () => {
    const solicitud = nueva();
    solicitud.resolverComoAprobada('usuario-2', DESTINO);
    expect(solicitud.instantanea()).toMatchObject({
      estado: 'aprobada',
      movimientoId: 'movimiento-1',
      resueltaPor: 'usuario-2',
    });
    expect(solicitud.instantanea().resueltaEn).toBeInstanceOf(Date);
  });

  it('rechazar y cancelar piden el motivo, que se recorta', () => {
    const rechazada = nueva();
    rechazada.rechazar('usuario-2', '  No procede ');
    expect(rechazada.instantanea()).toMatchObject({ estado: 'rechazada', motivo: 'No procede' });
    const cancelada = nueva();
    cancelada.cancelar('usuario-1', 'Error de monto');
    expect(cancelada.instantanea().estado).toBe('cancelada');
    expect(() => nueva().rechazar('usuario-2', '  ')).toThrow(MotivoDeSolicitudInvalido);
    expect(() => nueva().cancelar('usuario-1', 'x'.repeat(301))).toThrow(MotivoDeSolicitudInvalido);
  });

  it('lo ya resuelto no se vuelve a resolver', () => {
    const solicitud = nueva();
    solicitud.rechazar('usuario-2', 'No');
    expect(() => solicitud.resolverComoAprobada('usuario-3', DESTINO)).toThrow(SolicitudNoPendiente);
    expect(() => solicitud.cancelar('usuario-1', 'Otra vez')).toThrow(SolicitudNoPendiente);
  });
});

describe('Solicitud: la referencia del banco', () => {
  const aprobada = (cambios: Partial<DatosDeSolicitud> = {}) => {
    const solicitud = nueva({ tipo: 'nota_de_debito', chequeraId: null, ...cambios });
    solicitud.resolverComoAprobada('usuario-2', DESTINO);
    return solicitud;
  };

  it('queda anotada con quien la registró y sin espacios a los lados', () => {
    const solicitud = aprobada();
    expect(solicitud.registrarReferencia('usuario-3', ' BANCA-123 ')).toBe('BANCA-123');
    expect(solicitud.instantanea()).toMatchObject({ ejecutadaPor: 'usuario-3' });
    expect(solicitud.instantanea().ejecutadaEn).toBeInstanceOf(Date);
  });

  it('solo en lo aprobado, no en un cheque y con texto válido', () => {
    expect(() => nueva().registrarReferencia('usuario-3', 'X')).toThrow(SolicitudNoAprobada);
    const deCheque = nueva();
    deCheque.resolverComoAprobada('usuario-2', DESTINO);
    expect(() => deCheque.registrarReferencia('usuario-3', 'X')).toThrow(SolicitudSinReferenciaDelBanco);
    expect(() => aprobada().registrarReferencia('usuario-3', '  ')).toThrow(ReferenciaDelBancoInvalida);
  });
});
