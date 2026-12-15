import { describe, expect, it } from 'vitest';
import { anulacionDe, datosDeAnulacion } from './edicion-de-anulacion';
import { areteNuevo, datosDeArete } from './edicion-de-arete';
import { datosDeDestete, datosDeSecado, desteteNuevo, secadoNuevo } from './edicion-de-secado-y-destete';

const animal = { id: 'a-1', rotulo: '0123' };

describe('secar', () => {
  it('manda la hembra y el día', () => {
    expect(datosDeSecado(secadoNuevo(animal, '2026-12-01'), '2026-12-01')).toEqual({
      datos: { hembraId: 'a-1', fecha: '2026-12-01' },
    });
  });

  it('no acepta un día futuro', () => {
    expect(datosDeSecado(secadoNuevo(animal, '2026-12-03'), '2026-12-01')).toMatchObject({
      errores: { fecha: expect.stringContaining('futura') },
    });
  });
});

describe('destetar', () => {
  it('sin peso solo manda el día', () => {
    expect(datosDeDestete(desteteNuevo(animal, '2026-12-01'), 'kg', '2026-12-01')).toEqual({
      datos: { animalId: 'a-1', fecha: '2026-12-01', pesoKg: null, metodoDelPeso: 'bascula' },
    });
  });

  it('con peso lo convierte a kilos desde la unidad de la empresa', () => {
    const edicion = { ...desteteNuevo(animal, '2026-12-01'), peso: '440,92', metodo: 'cinta' as const };
    expect(datosDeDestete(edicion, 'lb', '2026-12-01')).toMatchObject({
      datos: { pesoKg: '200.00', metodoDelPeso: 'cinta' },
    });
  });

  it('un peso mal escrito se señala en su campo', () => {
    const edicion = { ...desteteNuevo(animal, '2026-12-01'), peso: 'mucho' };
    expect(datosDeDestete(edicion, 'kg', '2026-12-01')).toMatchObject({ errores: { pesoKg: expect.any(String) } });
  });
});

describe('ponerle arete', () => {
  it('pide el número y lo manda como cambio de arete', () => {
    expect(datosDeArete(areteNuevo(animal), '2026-12-01')).toEqual({
      errores: { nuevo: 'Escriba el número del arete.' },
    });
    expect(datosDeArete({ ...areteNuevo(animal), arete: ' 0456 ' }, '2026-12-01')).toEqual({
      datos: { animalId: 'a-1', cambio: { campo: 'arete', nuevo: '0456', motivo: 'otro', fecha: '2026-12-01' } },
    });
  });
});

describe('anular un parto', () => {
  const parto = { id: 'p-1' } as Parameters<typeof anulacionDe>[0];

  it('exige el motivo', () => {
    expect(datosDeAnulacion(anulacionDe(parto))).toMatchObject({ errores: { motivo: expect.any(String) } });
  });

  it('manda el parto y el motivo sin espacios sobrantes', () => {
    expect(datosDeAnulacion({ ...anulacionDe(parto), motivo: '  Vaca equivocada ' })).toEqual({
      datos: { partoId: 'p-1', motivo: 'Vaca equivocada' },
    });
  });
});
