import { describe, expect, it } from 'vitest';
import {
  exigirAbierta,
  exigirDisputable,
  exigirQueAclare,
  exigirQueSeAclareEnSuSitio,
  exigirSinDisputaAbierta,
  periodoLimiteDeLaDisputa,
  textoDeDisputaValido,
  type DisputaDeAnulacion,
  type HechosParaAclarar,
} from './disputa-de-anulacion.js';

const abierta: DisputaDeAnulacion = {
  id: 'd1',
  documentoId: 'doc-1',
  motivo: 'Sí pagamos',
  pruebaDePago: 'Cheque 1',
  periodoLimite: '2026-03-01',
  situacion: 'abierta',
  documentoNuevoId: null,
  motivoDelCierre: null,
  origen: 'libro-de-compras',
};

const anulado: HechosParaAclarar = { vigente: false, proveedorId: 'p1', destino: 'caja-chica', esNota: false };
const nuevo: HechosParaAclarar = { ...anulado, vigente: true };

describe('el período límite', () => {
  it('es el último período con crédito: emisión más dos meses, por período y no día a día', () => {
    expect(periodoLimiteDeLaDisputa('2026-01-15')).toBe('2026-03-01');
    expect(periodoLimiteDeLaDisputa('2026-11-30')).toBe('2027-01-01');
  });
});

describe('qué se puede disputar', () => {
  it('solo un documento anulado porque el emisor anuló la FEL', () => {
    expect(() => exigirDisputable({ anulado: true, causaDeAnulacion: 'fel_anulada_por_el_emisor' })).not.toThrow();
    expect(() => exigirDisputable({ anulado: true, causaDeAnulacion: 'error_de_captura' })).toThrow('Solo se disputa');
    expect(() => exigirDisputable({ anulado: false, causaDeAnulacion: null })).toThrow('Solo se disputa');
  });

  it('una sola disputa abierta por documento, y cerrar exige una abierta', () => {
    expect(() => exigirSinDisputaAbierta(null)).not.toThrow();
    expect(() => exigirSinDisputaAbierta(abierta)).toThrow('ya tiene una disputa abierta');
    expect(exigirAbierta(abierta)).toBe(abierta);
    expect(() => exigirAbierta(null)).toThrow('no tiene una disputa abierta');
  });

  it('el motivo y la prueba van recortados, de 1 a 300 caracteres', () => {
    expect(textoDeDisputaValido('  Cheque 1  ', 'la prueba')).toBe('Cheque 1');
    expect(() => textoDeDisputaValido('   ', 'la prueba')).toThrow('Escriba la prueba');
    expect(() => textoDeDisputaValido('x'.repeat(301), 'la prueba')).toThrow('300');
    expect(() => textoDeDisputaValido(null, 'la prueba')).toThrow();
  });
});

describe('qué documento aclara la disputa', () => {
  it('una factura vigente del mismo proveedor y destino', () => {
    expect(() => exigirQueAclare(anulado, nuevo)).not.toThrow();
  });

  it.each([
    [{ vigente: false }, 'no está vigente'],
    [{ esNota: true }, 'es una nota'],
    [{ proveedorId: 'p2' }, 'otro proveedor'],
    [{ destino: 'cuentas-por-pagar' as const }, 'otro destino'],
  ])('rechaza %j', (cambio, razon) => {
    expect(() => exigirQueAclare(anulado, { ...nuevo, ...cambio })).toThrow(razon);
  });

  it('con destino Caja chica solo se aclara desde Caja chica', () => {
    expect(() => exigirQueSeAclareEnSuSitio({ destino: 'caja-chica', origen: 'libro-de-compras' })).toThrow(
      'Caja chica',
    );
    expect(() => exigirQueSeAclareEnSuSitio({ destino: 'caja-chica', origen: 'caja-chica' })).not.toThrow();
    expect(() =>
      exigirQueSeAclareEnSuSitio({ destino: 'cuentas-por-pagar', origen: 'libro-de-compras' }),
    ).not.toThrow();
  });
});
