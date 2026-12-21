import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { PlantacionFueraDeEstado } from './errores-de-cierres.js';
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

  describe('pérdida total en formación', () => {
    it('pasa a perdida con la fecha y la causa, y se puede deshacer', () => {
      const plantacion = Plantacion.crear(empresaId, datos());

      plantacion.perderPorCompleto({ fecha: '2026-10-01', causa: ' Se perdió todo ' });

      expect(plantacion.instantanea()).toMatchObject({
        ...{ estado: 'perdida', fechaDeRetiro: '2026-10-01', causaDeRetiro: 'Se perdió todo' },
        fechaDeInicioDeProduccion: null,
      });
      plantacion.deshacerPerdida();
      expect(plantacion.instantanea()).toMatchObject({
        estado: 'en_formacion',
        fechaDeRetiro: null,
        causaDeRetiro: null,
      });
    });

    it('rechaza lo que no está en formación, la fecha anterior a la siembra y la causa vacía', () => {
      const plantacion = Plantacion.crear(empresaId, datos());

      expect(() => plantacion.perderPorCompleto({ fecha: '2026-05-01', causa: 'Sequía' })).toThrow(PlantacionInvalida);
      expect(() => plantacion.perderPorCompleto({ fecha: '2026-10-01', causa: ' ' })).toThrow(PlantacionInvalida);
      expect(() => plantacion.deshacerPerdida()).toThrow(PlantacionFueraDeEstado);
      plantacion.perderPorCompleto({ fecha: '2026-10-01', causa: 'Sequía' });
      expect(() => plantacion.perderPorCompleto({ fecha: '2026-10-02', causa: 'Otra' })).toThrow(
        PlantacionFueraDeEstado,
      );
    });
  });
});
