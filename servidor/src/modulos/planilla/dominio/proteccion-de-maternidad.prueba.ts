import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { ProteccionDeMaternidad, type UbicacionDeProteccion } from './proteccion-de-maternidad.js';
import type { DatosDeProteccion } from './reglas-de-proteccion-de-maternidad.js';
import {
  cotaLegalDeLactancia,
  proponerFinDeLactancia,
  type ReglasDeLactancia,
} from './reglas-de-proteccion-de-maternidad.js';

const LEY: ReglasDeLactancia = { descansoPostnatalDias: 54, mesesDeLaLey: 10, mesesPropuestos: 10 };

const ubicacion: UbicacionDeProteccion = {
  empresaId: Identificador.nuevo(),
  trabajadorId: 't-1',
  relacionId: 'r-1',
  localidadId: 'l-1',
  grupoDePagoId: null,
};
const contexto = { hoy: '2026-12-16', relacion: { fechaDeInicio: '2026-01-01', fechaDeFin: null } };
const datos: DatosDeProteccion = {
  fechaDeAviso: '2026-10-01',
  fechaDeCertificacion: '2026-10-15',
  fechaProbableDeParto: '2027-02-01',
  fechaRealDeParto: null,
  fechaFinDeLactancia: null,
};

describe('protección de maternidad', () => {
  it('se crea abierta, sin cierre ni autorización', () => {
    const proteccion = ProteccionDeMaternidad.crear(ubicacion, datos, contexto);

    expect(proteccion.finDeLaProteccion()).toBeNull();
    expect(proteccion.estaProtegidaEn('2027-05-01')).toBe(true);
    expect(proteccion.estaProtegidaEn('2026-09-30')).toBe(false);
    expect(proteccion.estaAutorizada()).toBe(false);
  });

  it.each([
    ['una certificación anterior al aviso', { fechaDeCertificacion: '2026-09-01' }],
    ['un parto real futuro', { fechaRealDeParto: '2027-01-01' }],
    ['un fin de lactancia sin parto real', { fechaFinDeLactancia: '2027-10-01' }],
    ['un fin de lactancia anterior al parto', { fechaRealDeParto: '2026-12-01', fechaFinDeLactancia: '2026-11-01' }],
    ['una fecha que no existe', { fechaProbableDeParto: '2027-02-30' }],
    ['un aviso antes del inicio de la relación', { fechaDeAviso: '2025-12-31' }],
  ])('rechaza %s', (_nombre, cambio) => {
    expect(() => ProteccionDeMaternidad.crear(ubicacion, { ...datos, ...cambio }, contexto)).toThrow(
      expect.objectContaining({ codigo: 'proteccion_de_maternidad_invalida' }),
    );
  });

  it('el aviso no puede caer después de que terminó la relación', () => {
    const terminada = { hoy: '2026-12-16', relacion: { fechaDeInicio: '2026-01-01', fechaDeFin: '2026-09-30' } };

    expect(() => ProteccionDeMaternidad.crear(ubicacion, datos, terminada)).toThrow(/dentro de la relación/);
  });

  it('el fin de la protección es el cierre o el fin de la lactancia, el que llegue primero', () => {
    const proteccion = ProteccionDeMaternidad.crear(ubicacion, datos, contexto);
    proteccion.corregir({ ...datos, fechaRealDeParto: '2026-12-01', fechaFinDeLactancia: '2027-10-01' }, contexto);
    expect(proteccion.finDeLaProteccion()).toBe('2027-10-01');

    proteccion.cerrar('2027-03-01');

    expect(proteccion.finDeLaProteccion()).toBe('2027-03-01');
    expect(proteccion.estaProtegidaEn('2027-03-02')).toBe(false);
  });

  it('no se cierra dos veces ni antes del aviso', () => {
    const proteccion = ProteccionDeMaternidad.crear(ubicacion, datos, contexto);
    expect(() => proteccion.cerrar('2026-09-01')).toThrow(/anterior al aviso/);
    const cerrada = ProteccionDeMaternidad.crear(ubicacion, datos, contexto);
    cerrada.cerrar('2026-11-01');

    expect(() => cerrada.cerrar('2026-11-02')).toThrow(expect.objectContaining({ codigo: 'proteccion_sin_cambios' }));
  });

  it('anotar la autorización pide juzgado, expediente y fecha, y anular la deja sin cambios', () => {
    const proteccion = ProteccionDeMaternidad.crear(ubicacion, datos, contexto);
    expect(() =>
      proteccion.autorizar({ juzgado: ' ', expediente: 'E-1', fechaDeAutorizacion: '2026-12-01' }),
    ).toThrow();

    proteccion.autorizar({ juzgado: 'Juzgado 2.º de Trabajo', expediente: 'E-1', fechaDeAutorizacion: '2026-12-01' });
    expect(proteccion.estaAutorizada()).toBe(true);

    proteccion.anular('2026-12-16T10:00:00.000Z');
    expect(proteccion.estaProtegidaEn('2027-01-01')).toBe(false);
    expect(() => proteccion.corregir(datos, contexto)).toThrow(
      expect.objectContaining({ codigo: 'proteccion_sin_cambios' }),
    );
  });

  it('propone el fin de la lactancia desde el regreso a las labores: parto, 54 días de descanso y los meses', () => {
    expect(proponerFinDeLactancia('2026-09-01', LEY)).toBe('2027-08-25');
    expect(proponerFinDeLactancia('2026-09-01', { ...LEY, mesesPropuestos: 12 })).toBe('2027-10-25');
    expect(proponerFinDeLactancia(null, LEY)).toBeNull();
    expect(proponerFinDeLactancia('2026-09-01', null)).toBeNull();
  });

  it('rechaza un fin de lactancia anterior a la cota de la ley, pero lo deja alargar', () => {
    const conParto = { ...datos, fechaRealDeParto: '2026-09-01' };
    const contextoConLey = { ...contexto, lactancia: LEY };
    const crear = (fechaFinDeLactancia: string) =>
      ProteccionDeMaternidad.crear(ubicacion, { ...conParto, fechaFinDeLactancia }, contextoConLey);

    expect(cotaLegalDeLactancia('2026-09-01', LEY)).toBe('2027-08-25');
    expect(() => crear('2027-08-24')).toThrow(
      expect.objectContaining({ codigo: 'fin_de_lactancia_anterior_a_la_ley' }),
    );
    expect(() => crear('2027-08-25')).not.toThrow();
    expect(() => crear('2027-12-01')).not.toThrow();
    // Sin las cifras de la ley (soporte no las cargó) no se revisa la cota.
    expect(() =>
      ProteccionDeMaternidad.crear(ubicacion, { ...conParto, fechaFinDeLactancia: '2026-10-01' }, contexto),
    ).not.toThrow();
  });
});
