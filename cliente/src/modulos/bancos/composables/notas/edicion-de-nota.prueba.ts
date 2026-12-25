import { describe, expect, it } from 'vitest';
import type { Movimiento } from '../../servicios/movimientos.api';
import type { DatosNota } from '../../servicios/notas.api';
import { datosDeNota, edicionDe } from './edicion-de-nota';

const datos: DatosNota = {
  cuentaBancariaId: '00000000-0000-4000-8000-000000000001',
  tipo: 'credito',
  fecha: '2026-01-15',
  monto: '12.50',
  referencia: 'Registro de prueba',
  beneficiario: 'Registro de prueba',
  observaciones: 'Una nota de prueba.',
  conceptoId: 'concepto-1',
  interesBruto: null,
  isrRetenido: null,
  isrConstanciaEnQuetzales: null,
};
const nota: Movimiento = {
  id: 'registro-1',
  ...datos,
  moneda: 'GTQ',
  tipoDeCambio: '1',
  montoEnQuetzales: '12.50',
  fechaDelTipoDeCambio: null,
  conceptoId: 'concepto-1',
  saldoInicial: false,
  cuentaBancariaNombre: null,
  anuladoEn: null,
  motivoDeAnulacion: null,
  transferenciaId: null,
  chequeId: null,
  numeroDeCheque: null,
  numero: null,
  anioDeNumero: 0,
  moduloDeOrigen: null,
  documentoDeOrigenId: null,
  conciliacionId: null,
  revertidoEn: null,
  motivoDeReversion: null,
  revierteAId: null,
  parteDeApertura: null,
  puedeAnular: true,
  puedeEliminar: true,
  conceptoNombre: 'Concepto de prueba',
  puedeReclasificar: true,
  puedeAsignarTercero: false,
  terceroId: null,
  terceroNombre: null,
  puedeCorregir: true,
  ligas: [],
  marcadaParaModulo: null,
  desglose: [],
  puedeMarcar: false,
  puedeDesmarcar: false,
};

describe('ventana de notas', () => {
  it('el concepto viaja con la nota y una nota nueva empieza sin concepto', () => {
    expect(edicionDe(nota).conceptoId).toBe('concepto-1');
    expect(edicionDe().conceptoId).toBeNull();
    expect(datosDeNota(edicionDe()).conceptoId).toBe('');
  });

  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeNota(edicionDe(nota))).toEqual(datos);
    expect(edicionDe(nota).id).toBe(nota.id);
  });

  it('el ISR de la constancia en quetzales viaja con la nota y vacío se manda como nulo (U-8)', () => {
    const conConstancia = { ...nota, isrConstanciaEnQuetzales: '76.00' };

    expect(edicionDe(conConstancia).isrConstanciaEnQuetzales).toBe('76.00');
    expect(datosDeNota(edicionDe(conConstancia)).isrConstanciaEnQuetzales).toBe('76.00');
    expect(datosDeNota(edicionDe()).isrConstanciaEnQuetzales).toBeNull();
  });

  it('solo manda la confirmación del tipo anterior si se marcó', () => {
    expect(datosDeNota(edicionDe(nota))).not.toHaveProperty('confirmarTipoAnterior');
    expect(datosDeNota({ ...edicionDe(nota), confirmarTipoAnterior: true })).toMatchObject({
      confirmarTipoAnterior: true,
    });
  });

  it('un registro nuevo empieza sin id, con el tipo elegido en el encabezado', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null, tipo: 'credito' });
    expect(edicionDe(undefined, 'debito')).toMatchObject({ abierta: true, id: null, tipo: 'debito' });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeNota(edicionDe())).toMatchObject({ referencia: null, beneficiario: null, observaciones: null });
  });

  it('los intereses viajan como texto, o como null si la nota no los lleva', () => {
    const conIntereses = { ...nota, monto: '90.00', interesBruto: '100.00', isrRetenido: '10.00' };

    expect(edicionDe(conIntereses)).toMatchObject({ interesBruto: '100.00', isrRetenido: '10.00' });
    expect(datosDeNota(edicionDe(conIntereses))).toMatchObject({ interesBruto: '100.00', isrRetenido: '10.00' });
    expect(datosDeNota(edicionDe())).toMatchObject({ interesBruto: null, isrRetenido: null });
  });

  it('una nota nueva no nace marcada; al marcarla se manda la marca y no el concepto', () => {
    const edicion = { ...edicionDe(undefined, 'debito'), conceptoId: 'concepto-1' };
    expect(edicion.marcarParaCuentasPorPagar).toBe(false);
    expect(datosDeNota(edicion)).toMatchObject({ conceptoId: 'concepto-1' });
    expect(datosDeNota(edicion).marcarParaCuentasPorPagar).toBeUndefined();

    const marcada = datosDeNota({ ...edicion, marcarParaCuentasPorPagar: true });
    expect(marcada.marcarParaCuentasPorPagar).toBe(true);
    expect(marcada).not.toHaveProperty('conceptoId');
  });
});
