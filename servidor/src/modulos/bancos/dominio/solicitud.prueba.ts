import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { ConceptoObligatorio } from './errores-de-conceptos.js';
import { BeneficiarioObligatorio, MontoInvalido, TransferenciaALaMismaCuenta } from './errores.js';
import { Solicitud, type DatosDeSolicitud } from './solicitud.js';

const empresaId = Identificador.nuevo<'Empresa'>();
const nivel = { aprobacionesRequeridas: 1 as const, acumuladoAlSolicitar: '100.00', numero: 1, anioDeNumero: 0 };

const cheque = (cambios: Partial<DatosDeSolicitud> = {}): DatosDeSolicitud => ({
  tipo: 'cheque',
  cuentaBancariaId: 'cuenta-1',
  cuentaDestinoId: null,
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
