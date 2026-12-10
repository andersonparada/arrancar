import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { EspecieDistintaDelLote, LoteCerrado, LoteInvalido, type HistoriaDelLote } from './errores-de-lotes.js';
import { Lote, type DatosDeLote } from './lote.js';

const SIN_HISTORIA: HistoriaDelLote = { primeraEntrada: null, ultimaSalida: null, primerTraslado: null };
const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDeLote> = {}): DatosDeLote => ({
  codigo: ' l-01 ',
  nombre: ' Novillos de levante ',
  localidadId: 'finca',
  especie: 'bovino',
  finalidad: 'levante',
  fechaDeInicio: '2026-03-01',
  pesoMetaKg: null,
  gdpMetaKg: null,
  fechaObjetivo: null,
  observaciones: null,
  ...cambios,
});

describe('lote', () => {
  it('nace abierto, con el código en mayúsculas y el nombre sin espacios de más', () => {
    const lote = Lote.crear(empresaId, datos()).instantanea();

    expect(lote).toMatchObject({
      codigo: 'L-01',
      nombre: 'Novillos de levante',
      estado: 'abierto',
      fechaDeCierre: null,
    });
  });

  it.each([
    ['un código con espacios o símbolos', { codigo: 'L 01!' }],
    ['un nombre vacío', { nombre: '   ' }],
    ['un peso meta de cero', { pesoMetaKg: '0' }],
    ['una ganancia diaria de 5 kg o más', { gdpMetaKg: '5' }],
    ['una fecha objetivo que no es posterior al inicio', { fechaObjetivo: '2026-03-01' }],
  ])('rechaza %s', (_caso, cambios) => {
    expect(() => Lote.crear(empresaId, datos(cambios))).toThrow(LoteInvalido);
  });

  it('con metas es un plan de levante y las acepta dentro de los límites', () => {
    const lote = Lote.crear(
      empresaId,
      datos({ pesoMetaKg: '450.00', gdpMetaKg: '0.850', fechaObjetivo: '2026-09-01' }),
    );

    expect(lote.instantanea()).toMatchObject({ pesoMetaKg: '450.00', gdpMetaKg: '0.850' });
  });

  it('se cierra con una fecha no anterior a su inicio y se reabre', () => {
    const lote = Lote.crear(empresaId, datos());

    expect(() => lote.cerrar('2026-02-01', SIN_HISTORIA)).toThrow(LoteInvalido);
    lote.cerrar('2026-06-01', SIN_HISTORIA);
    expect(lote.instantanea()).toMatchObject({ estado: 'cerrado', fechaDeCierre: '2026-06-01' });
    expect(() => lote.cerrar('2026-06-02', SIN_HISTORIA)).toThrow(CambioSinEfecto);
    lote.reabrir();
    expect(lote.instantanea()).toMatchObject({ estado: 'abierto', fechaDeCierre: null });
    expect(() => lote.reabrir()).toThrow(CambioSinEfecto);
  });

  it('cerrado no se edita ni recibe animales; abierto solo recibe los de su especie', () => {
    const lote = Lote.crear(empresaId, datos());

    expect(() => lote.exigirQueAdmita('bubalino')).toThrow(EspecieDistintaDelLote);
    lote.cerrar('2026-06-01', SIN_HISTORIA);
    expect(() => lote.exigirQueAdmita('bovino')).toThrow(LoteCerrado);
    expect(() => lote.cambiarDatos({ ...datos(), nombre: 'Otro' }, SIN_HISTORIA)).toThrow(LoteCerrado);
  });

  it('el inicio no pasa de la primera entrada ni del primer traslado, y el cierre no es anterior a la última salida', () => {
    const lote = Lote.crear(empresaId, datos());
    const nuevo = { ...datos(), fechaDeInicio: '2026-03-10' };

    expect(() => lote.cambiarDatos(nuevo, { ...SIN_HISTORIA, primeraEntrada: '2026-03-05' })).toThrow(LoteInvalido);
    expect(() => lote.cambiarDatos(nuevo, { ...SIN_HISTORIA, primerTraslado: '2026-03-05' })).toThrow(LoteInvalido);
    expect(() => lote.cambiarDatos(nuevo, { ...SIN_HISTORIA, primeraEntrada: '2026-03-10' })).not.toThrow();
    expect(() => lote.cerrar('2026-04-01', { ...SIN_HISTORIA, ultimaSalida: '2026-04-02' })).toThrow(LoteInvalido);
    lote.cerrar('2026-04-02', { ...SIN_HISTORIA, ultimaSalida: '2026-04-02' });
  });
});
