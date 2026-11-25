import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { edicionDeCheque } from '../cheques/edicion-de-cheque';
import { edicionDe as edicionDeNota } from '../notas/edicion-de-nota';
import { edicionDe as edicionDeTransferencia } from '../transferencias/edicion-de-transferencia';
import {
  detallesDeAprobacion,
  motivoParaNoSolicitarNota,
  solicitudDeCheque,
  solicitudDeNota,
  solicitudDeTransferencia,
  textoDeAprobacionRequerida,
} from './edicion-de-solicitud';

beforeEach(() => setActivePinia(createPinia()));

const conflicto = (detalles: unknown, codigo = 'requiere_aprobacion') =>
  new ErrorApi(409, { codigo, mensaje: 'Necesita aprobación.', detalles });

describe('detallesDeAprobacion', () => {
  it('lee los detalles del 409 de aprobación', () => {
    expect(detallesDeAprobacion(conflicto({ aprobadores: 2, acumulado: '60000.00', nivel: 2 }))).toEqual({
      aprobadores: 2,
      acumulado: '60000.00',
      nivel: 2,
    });
  });

  it('ignora otros conflictos y errores que no son de la API', () => {
    expect(detallesDeAprobacion(conflicto({ aprobadores: 1, acumulado: '1.00' }, 'otro'))).toBeNull();
    expect(detallesDeAprobacion(new Error('falló'))).toBeNull();
  });

  it('no se fía de detalles incompletos', () => {
    expect(detallesDeAprobacion(conflicto({ aprobadores: 3, acumulado: '1.00', nivel: 3 }))).toBeNull();
    expect(detallesDeAprobacion(conflicto(null))).toBeNull();
  });
});

describe('textoDeAprobacionRequerida', () => {
  it('dice cuántas personas deben aprobar y cuánto suma', () => {
    const uno = textoDeAprobacionRequerida({ aprobadores: 1, acumulado: '5000.00', nivel: 1 });
    const dos = textoDeAprobacionRequerida({ aprobadores: 2, acumulado: '60000.00', nivel: 2 });
    expect(uno).toContain('otra persona');
    expect(uno).toContain('5,000.00');
    expect(dos).toContain('2 personas distintas');
  });
});

describe('datos de la solicitud', () => {
  it('cheque: lleva la chequera, recorta el beneficiario y manda lo vacío como nulo', () => {
    const edicion = {
      ...edicionDeCheque(),
      fecha: '2026-11-24',
      monto: 1500,
      beneficiario: ' Juan Pérez ',
      conceptoId: 'concepto-1',
    };
    expect(solicitudDeCheque(edicion, 'chequera-1')).toEqual({
      tipo: 'cheque',
      chequeraId: 'chequera-1',
      fecha: '2026-11-24',
      monto: '1500',
      beneficiario: 'Juan Pérez',
      conceptoId: 'concepto-1',
      noNegociable: true,
      paraAbonoEnCuenta: false,
      referencia: null,
      observaciones: null,
    });
  });

  it('nota de débito: va con su cuenta y concepto', () => {
    const edicion = {
      ...edicionDeNota(undefined, 'debito'),
      cuentaBancariaId: 'cuenta-1',
      fecha: '2026-11-24',
      monto: '800.00',
      beneficiario: 'Proveedor',
      conceptoId: 'concepto-2',
    };
    expect(solicitudDeNota(edicion)).toMatchObject({
      tipo: 'nota_de_debito',
      cuentaBancariaId: 'cuenta-1',
      conceptoId: 'concepto-2',
      beneficiario: 'Proveedor',
    });
  });

  it('transferencia: cuenta de origen y de destino', () => {
    const edicion = {
      ...edicionDeTransferencia(),
      cuentaOrigenId: 'a',
      cuentaDestinoId: 'b',
      fecha: '2026-11-24',
      monto: '10.00',
    };
    expect(solicitudDeTransferencia(edicion)).toMatchObject({
      tipo: 'transferencia',
      cuentaOrigenId: 'a',
      cuentaDestinoId: 'b',
    });
  });
});

describe('motivoParaNoSolicitarNota', () => {
  it('avisa cuando la nota lleva intereses o va marcada para Cuentas por pagar (se perderían)', () => {
    const nota = edicionDeNota(undefined, 'debito');
    expect(motivoParaNoSolicitarNota(nota)).toBeNull();
    expect(motivoParaNoSolicitarNota({ ...nota, interesBruto: '10.00' })).toContain('intereses');
    expect(motivoParaNoSolicitarNota({ ...nota, marcarParaCuentasPorPagar: true })).toContain('Cuentas por pagar');
  });
});
