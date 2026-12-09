import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { PlantacionInvalida } from './errores-de-ciclos.js';
import { Plantacion, type DatosDePlantacion } from './plantacion.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDePlantacion> = {}): DatosDePlantacion => ({
  codigo: 'CAFE-1',
  localidadId: crypto.randomUUID(),
  cultivoId: crypto.randomUUID(),
  variedadId: null,
  fechaDeSiembra: '2026-06-01',
  plantas: 4000,
  distanciamiento: ' 2 × 1 m ',
  observaciones: null,
  parcelas: [{ parcelaId: crypto.randomUUID(), superficieCentesimas: 350_000 }],
  ...cambios,
});

describe('Plantacion', () => {
  it('nace en formación, sin producción ni activo', () => {
    const plantacion = Plantacion.crear(empresaId, datos());

    expect(plantacion.instantanea()).toMatchObject({
      estado: 'en_formacion',
      fechaDeInicioDeProduccion: null,
      activoFijoId: null,
      distanciamiento: '2 × 1 m',
    });
  });

  it.each([
    ['código inválido', { codigo: 'café' }],
    ['plantas en cero', { plantas: 0 }],
    ['sin parcelas', { parcelas: [] }],
    ['fecha que no existe', { fechaDeSiembra: '2026-13-01' }],
    ['superficie en cero', { parcelas: [{ parcelaId: 'a', superficieCentesimas: 0 }] }],
  ])('rechaza %s', (_caso, cambios) => {
    expect(() => Plantacion.crear(empresaId, datos(cambios))).toThrow(PlantacionInvalida);
  });

  it('solo cambia los datos descriptivos', () => {
    const plantacion = Plantacion.crear(empresaId, datos());
    const antes = plantacion.instantanea();

    plantacion.cambiarDatos({ variedadId: null, plantas: 4200, distanciamiento: null, observaciones: 'Resiembra' });

    expect(plantacion.instantanea()).toMatchObject({
      codigo: antes.codigo,
      parcelas: antes.parcelas,
      plantas: 4200,
      observaciones: 'Resiembra',
    });
  });
});
