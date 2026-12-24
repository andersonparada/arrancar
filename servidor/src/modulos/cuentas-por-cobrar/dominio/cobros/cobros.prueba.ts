import { describe, expect, it } from 'vitest';
import {
  avisosDeAnticipo,
  esAnticipo,
  exigirDteEnReciboDeCobro,
  revisarAnticipo,
  type AnticipoPedido,
} from './anticipos.js';
import { hashDelCobroDirecto, pideSegundaPersona } from './controles-del-directo.js';
import { exigirDatosDelMedio, exigirMedio, mediosDelDirecto, type EntornoDelDirecto } from './medios-del-cobro.js';
import {
  exigirFechaDelCobro,
  exigirMontoDelCobro,
  exigirQueCabenEnCadaCargo,
  saldoAFavorDelCobro,
  type CargoParaCobrar,
} from './lineas-del-cobro.js';
import { numeroImpresoDelRecibo } from './numero-del-recibo.js';
import type { DocumentoPorCobrar } from '../documento-por-cobrar.js';

const documento = (cambios: Partial<DocumentoPorCobrar> = {}): DocumentoPorCobrar => ({
  id: crypto.randomUUID(),
  origen: 'libro_de_ventas',
  ingresadoEl: null,
  documentoId: crypto.randomUUID(),
  clase: 'cargo',
  tipo: 'factura',
  clienteId: 'c1',
  serie: 'A',
  numero: '1',
  documentoAfectadoId: null,
  fechaEmision: '2026-03-10',
  vencimiento: '2026-04-10',
  totalCentavos: 10000,
  contrasenaDelCliente: null,
  fechaDeContrasena: null,
  fechaProbableDePago: null,
  estado: 'vigente',
  ...cambios,
});

describe('medios del cobro directo (§24.8-E)', () => {
  const tabla: Array<[EntornoDelDirecto, string[]]> = [
    [{ cajaEncendida: false, bancosActivo: true }, ['efectivo']],
    [{ cajaEncendida: false, bancosActivo: false }, ['efectivo', 'cheque', 'transferencia', 'tarjeta']],
    [{ cajaEncendida: true, bancosActivo: true }, []],
    [{ cajaEncendida: true, bancosActivo: false }, ['cheque', 'transferencia', 'tarjeta']],
  ];

  it.each(tabla)('con %o admite %j', (entorno, medios) => {
    expect(mediosDelDirecto(entorno)).toEqual(medios);
  });

  it('con la caja y Bancos activos, el cobro directo no está disponible', () => {
    expect(() => exigirMedio('directo', 'efectivo', { cajaEncendida: true, bancosActivo: true })).toThrow(
      expect.objectContaining({ codigo: 'cobro_directo_no_disponible' }),
    );
  });

  it('rechaza un medio fuera de la tabla y pide el medio en depósito, nota y directo', () => {
    const solo = { cajaEncendida: false, bancosActivo: true };
    expect(() => exigirMedio('directo', 'cheque', solo)).toThrow(
      expect.objectContaining({ codigo: 'medio_de_cobro_no_admitido' }),
    );
    expect(() => exigirMedio('deposito', undefined, solo)).toThrow(
      expect.objectContaining({ codigo: 'dato_de_cobro_faltante' }),
    );
    expect(() => exigirMedio('deposito', 'tarjeta', solo)).toThrow(
      expect.objectContaining({ codigo: 'medio_de_cobro_no_admitido' }),
    );
    expect(exigirMedio('solo_retenciones', undefined, solo)).toBeNull();
    expect(() => exigirMedio('solo_retenciones', 'efectivo', solo)).toThrow();
  });

  it('el directo con un medio distinto del efectivo exige referencia, y el cheque su banco', () => {
    const base = { medio: 'transferencia' as const, referencia: null, bancoDelCheque: null };
    expect(() => exigirDatosDelMedio('directo', base)).toThrow(
      expect.objectContaining({ codigo: 'dato_de_cobro_faltante' }),
    );
    expect(exigirDatosDelMedio('directo', { ...base, medio: 'efectivo' }).referencia).toBeNull();
    expect(() => exigirDatosDelMedio('directo', { ...base, medio: 'cheque', referencia: '1234' })).toThrow(
      expect.objectContaining({ detalles: { campo: 'bancoDelCheque' } }),
    );
    expect(
      exigirDatosDelMedio('directo', { medio: 'cheque', referencia: ' 1234 ', bancoDelCheque: ' Banrural ' }),
    ).toEqual({ medio: 'cheque', referencia: '1234', bancoDelCheque: 'Banrural' });
  });
});

describe('dinero y líneas del cobro', () => {
  const cargo = (saldoCentavos: number): CargoParaCobrar => ({ documento: documento(), saldoCentavos });

  it('solo retenciones no lleva dinero ni líneas y sí al menos una retención', () => {
    const retencion = { retencionId: 'r1', cargoId: 'k1', montoCentavos: 500 };
    expect(() => exigirMontoDelCobro('solo_retenciones', 0, { lineas: [], retenciones: [] })).toThrow(
      expect.objectContaining({ codigo: 'cobro_sin_nada' }),
    );
    expect(() => exigirMontoDelCobro('solo_retenciones', 100, { lineas: [], retenciones: [retencion] })).toThrow();
    expect(() => exigirMontoDelCobro('solo_retenciones', 0, { lineas: [], retenciones: [retencion] })).not.toThrow();
  });

  it('las demás formas piden dinero y no aplican más de lo cobrado; lo que sobra queda a favor', () => {
    const lineas = [{ cargoId: 'k1', montoCentavos: 6000 }];
    expect(() => exigirMontoDelCobro('directo', 0, { lineas: [], retenciones: [] })).toThrow(
      expect.objectContaining({ codigo: 'monto_de_cobro_invalido' }),
    );
    expect(() => exigirMontoDelCobro('deposito', 5000, { lineas, retenciones: [] })).toThrow(
      expect.objectContaining({ codigo: 'aplicacion_excede_el_cobro' }),
    );
    expect(saldoAFavorDelCobro(10000, lineas)).toBe(4000);
  });

  it('la línea y las retenciones de un mismo cargo no pasan de su saldo', () => {
    const k = cargo(10000);
    const cargos = new Map([[k.documento.id, k]]);
    const linea = (centavos: number) => [{ cargoId: k.documento.id, montoCentavos: centavos }];
    const retencion = (centavos: number) => [{ retencionId: 'r', cargoId: k.documento.id, montoCentavos: centavos }];
    expect(() =>
      exigirQueCabenEnCadaCargo(cargos, { lineas: linea(9000), retenciones: retencion(1000) }),
    ).not.toThrow();
    expect(() => exigirQueCabenEnCadaCargo(cargos, { lineas: linea(9500), retenciones: retencion(1000) })).toThrow(
      expect.objectContaining({ codigo: 'retencion_excede_el_saldo' }),
    );
    expect(() => exigirQueCabenEnCadaCargo(cargos, { lineas: linea(10001), retenciones: [] })).toThrow(
      expect.objectContaining({ codigo: 'aplicacion_excede_el_saldo' }),
    );
  });

  it('la fecha no es futura ni anterior a lo que cobra', () => {
    expect(() => exigirFechaDelCobro('2026-03-20', { hoy: '2026-03-20', minima: '2026-03-10' })).not.toThrow();
    expect(() => exigirFechaDelCobro('2026-03-21', { hoy: '2026-03-20', minima: null })).toThrow();
    expect(() => exigirFechaDelCobro('2026-03-09', { hoy: '2026-03-20', minima: '2026-03-10' })).toThrow();
  });
});

describe('anticipos (§24.10-F)', () => {
  const servicio: AnticipoPedido = { naturaleza: 'servicio', fechaPactadaDePrestacion: '2026-08-01' };
  const como = (esUnAnticipo: boolean, tratamiento: 'aviso' | 'factura_obligatoria' = 'aviso') => ({
    esUnAnticipo,
    tratamiento,
  });

  it('un cobro sin aplicaciones es un anticipo y los demás no', () => {
    expect(esAnticipo('deposito', 0)).toBe(true);
    expect(esAnticipo('deposito', 2)).toBe(false);
    expect(esAnticipo('solo_retenciones', 0)).toBe(false);
  });

  it('exige decir si es de un bien o de un servicio, y no admite datos de anticipo si se aplica a cargos', () => {
    expect(() => revisarAnticipo(undefined, como(true))).toThrow(
      expect.objectContaining({ codigo: 'anticipo_sin_naturaleza' }),
    );
    expect(() => revisarAnticipo(servicio, como(false))).toThrow(
      expect.objectContaining({ codigo: 'anticipo_con_aplicaciones' }),
    );
    expect(revisarAnticipo(undefined, como(false))).toBeNull();
  });

  it('el anticipo de un servicio lleva la fecha pactada, con recibo o sin él (A1)', () => {
    expect(() => revisarAnticipo({ naturaleza: 'servicio' }, como(true))).toThrow(
      expect.objectContaining({ codigo: 'fecha_pactada_obligatoria' }),
    );
    expect(revisarAnticipo(servicio, como(true))).toMatchObject({ naturaleza: 'servicio', dte: null });
  });

  it('el recibo de anticipo va completo (autorización, serie y número) y solo en servicios', () => {
    const autorizacion = crypto.randomUUID();
    expect(() => revisarAnticipo({ ...servicio, autorizacionFel: autorizacion, serie: 'RA' }, como(true))).toThrow(
      expect.objectContaining({ codigo: 'dte_de_anticipo_incompleto' }),
    );
    expect(() =>
      revisarAnticipo({ naturaleza: 'bien', autorizacionFel: autorizacion, serie: 'RA', numero: '1' }, como(true)),
    ).toThrow(expect.objectContaining({ codigo: 'dte_de_anticipo_de_un_bien' }));
    const completo = revisarAnticipo(
      { ...servicio, autorizacionFel: autorizacion, serie: 'RA', numero: '9' },
      como(true),
    );
    expect(completo?.dte).toEqual({ autorizacionFel: autorizacion, serie: 'RA', numero: '9' });
  });

  it('con factura obligatoria se rechaza el anticipo de un bien, pero no el de un servicio', () => {
    expect(() => revisarAnticipo({ naturaleza: 'bien' }, como(true, 'factura_obligatoria'))).toThrow(
      expect.objectContaining({ codigo: 'anticipo_sin_factura' }),
    );
    expect(revisarAnticipo(servicio, como(true, 'factura_obligatoria'))).not.toBeNull();
    expect(revisarAnticipo({ naturaleza: 'bien' }, como(true))).not.toBeNull();
  });

  it('el aviso de servicios tiene dos ramas y la de eventos solo se ofrece en el régimen general (F1 y F2)', () => {
    const datos = revisarAnticipo(servicio, como(true))!;
    expect(avisosDeAnticipo(datos, { regimenGeneral: true, inscrita: true })).toHaveLength(2);
    const otros = avisosDeAnticipo(datos, { regimenGeneral: false, inscrita: true });
    expect(otros).toHaveLength(1);
    expect(otros[0]).toContain('Consulte a su contador');
    const bien = revisarAnticipo({ naturaleza: 'bien' }, como(true))!;
    expect(avisosDeAnticipo(bien, { regimenGeneral: true, inscrita: true })).toEqual([
      expect.stringContaining('se emite al entregarlo'),
    ]);
    expect(avisosDeAnticipo(bien, { regimenGeneral: false, inscrita: false })).toEqual([]);
  });
});

describe('controles del cobro directo y número del recibo', () => {
  const operacion = { clienteId: 'c1', montoCentavos: 5000, medio: 'efectivo', fecha: '2026-03-20' };

  it('el hash amarra la autorización a la operación', () => {
    expect(hashDelCobroDirecto(operacion)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDelCobroDirecto({ ...operacion, montoCentavos: 5001 })).not.toBe(hashDelCobroDirecto(operacion));
    expect(hashDelCobroDirecto({ ...operacion, medio: 'cheque' })).not.toBe(hashDelCobroDirecto(operacion));
  });

  it('pide segunda persona sobre el tope; con el tope en cero la piden todos', () => {
    expect(pideSegundaPersona(5000, 5000)).toBe(false);
    expect(pideSegundaPersona(5001, 5000)).toBe(true);
    expect(pideSegundaPersona(1, 0)).toBe(true);
  });

  it('arma el número impreso, con el año solo si la empresa reinicia cada año', () => {
    expect(numeroImpresoDelRecibo({ prefijo: 'RC', numero: 123, anio: 0 })).toBe('RC-000123');
    expect(numeroImpresoDelRecibo({ prefijo: 'RC', numero: 7, anio: 2026 })).toBe('RC-2026-000007');
    expect(numeroImpresoDelRecibo({ prefijo: 'RC', numero: 1234567, anio: 0 })).toBe('RC-1234567');
  });
});

describe('recibo de anticipo (DTE) y clase del recibo (CV-18)', () => {
  const anticipo = {
    naturaleza: 'servicio' as const,
    referenciaDeContrato: null,
    fechaPactadaDePrestacion: '2026-12-31',
    dte: { autorizacionFel: 'A', serie: 'S', numero: '1' },
  };

  it('no queda en un recibo de pago', () => {
    expect(() => exigirDteEnReciboDeCobro(anticipo, 'pago_de_control')).toThrow('documento fiscal');
    expect(() => exigirDteEnReciboDeCobro(anticipo, 'cobro')).not.toThrow();
    expect(() => exigirDteEnReciboDeCobro({ ...anticipo, dte: null }, 'pago_de_control')).not.toThrow();
  });
});
