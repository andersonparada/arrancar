import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { DestinosDeLecheNoCuadran, EntregasNoCuadran, EspecieNoOrdena, LecheInvalida } from './errores-de-leche.js';
import { Ordeno, type DatosDeOrdeno } from './ordeno.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDeOrdeno> = {}): DatosDeOrdeno => ({
  fecha: '2026-11-20',
  especie: 'bovino',
  turno: 'manana',
  hembrasOrdenadas: 12,
  litrosTotales: '100',
  litrosEntregados: '80',
  litrosATerneros: '10',
  litrosConsumoInterno: '5',
  litrosDescartados: '3',
  litrosMerma: '2',
  observaciones: null,
  entregas: [{ compradorId: null, comprador: 'Lácteos del Sur', litros: '80', referencia: 'B-1' }],
  ...cambios,
});

const registrar = (cambios: Partial<DatosDeOrdeno> = {}) => Ordeno.registrar(empresaId, 'finca', datos(cambios));

describe('el ordeño', () => {
  it('guarda los litros con dos decimales cuando los destinos suman el total', () => {
    const ordeno = registrar({ litrosMerma: '2.5', litrosTotales: '100.5' }).instantanea();

    expect(ordeno).toMatchObject({ litrosTotales: '100.50', litrosMerma: '2.50', litrosEntregados: '80.00' });
    expect(ordeno.entregas[0]).toMatchObject({ litros: '80.00', comprador: 'Lácteos del Sur' });
  });

  it('no cuadra si los destinos no suman el total, y dice cuánto suman', () => {
    expect(() => registrar({ litrosMerma: '0' })).toThrow(DestinosDeLecheNoCuadran);
    expect(() => registrar({ litrosMerma: '0' })).toThrow(/suman 98.00 y los litros totales son 100.00/);
  });

  it('suma sin errores de decimales', () => {
    const exacto = registrar({
      litrosTotales: '0.3',
      litrosEntregados: '0.1',
      litrosATerneros: '0.2',
      litrosConsumoInterno: '0',
      litrosDescartados: '0',
      litrosMerma: '0',
      entregas: [{ compradorId: null, comprador: 'Planta', litros: '0.1', referencia: null }],
    });

    expect(exacto.instantanea().litrosTotales).toBe('0.30');
  });

  it('las entregas suman los litros entregados; sin litros entregados no lleva entregas', () => {
    expect(() => registrar({ entregas: [] })).toThrow(EntregasNoCuadran);
    const dos = [
      { compradorId: null, comprador: 'A', litros: '50', referencia: null },
      { compradorId: null, comprador: 'B', litros: '20', referencia: null },
    ];
    expect(() => registrar({ entregas: dos })).toThrow(EntregasNoCuadran);
    const sinEntrega = { litrosEntregados: '0', litrosMerma: '82', entregas: [] };
    expect(registrar(sinEntrega).instantanea().entregas).toEqual([]);
  });

  it('rechaza litros totales en cero, litros mal escritos, comprador sin nombre y especies que no se ordeñan', () => {
    const sinNombre = [{ compradorId: null, comprador: '  ', litros: '80', referencia: null }];
    expect(() => registrar({ litrosTotales: '0', litrosMerma: '0' })).toThrow(LecheInvalida);
    expect(() => registrar({ litrosMerma: '2.555' })).toThrow(LecheInvalida);
    expect(() => registrar({ entregas: sinNombre })).toThrow(LecheInvalida);
    expect(() => registrar({ especie: 'porcino' })).toThrow(EspecieNoOrdena);
    expect(() => registrar({ hembrasOrdenadas: -1 })).toThrow(LecheInvalida);
  });

  it('corregir cambia los datos y las entregas; igual que antes no es un cambio', () => {
    const ordeno = registrar();

    expect(() => ordeno.corregir(datos())).toThrow(CambioSinEfecto);

    ordeno.corregir(datos({ turno: 'tarde' }));

    expect(ordeno.instantanea().turno).toBe('tarde');
    expect(ordeno.instantanea().localidadId).toBe('finca');
  });
});
