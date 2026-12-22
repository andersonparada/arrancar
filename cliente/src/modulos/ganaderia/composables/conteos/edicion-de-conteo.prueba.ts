import { describe, expect, it } from 'vitest';
import { conteoNuevo, datosDeConteo, queFaltaParaAbrirConteo } from './edicion-de-conteo';

const HOY = '2026-12-14';

describe('edición de un conteo', () => {
  it('abre con la fecha de hoy y el responsable dado', () => {
    expect(conteoNuevo('Marta', HOY)).toMatchObject({
      fecha: HOY,
      responsable: 'Marta',
      localidadId: null,
      alcance: 'finca',
    });
    expect(conteoNuevo('Marta', HOY, 'potrero').alcance).toBe('potrero');
  });

  it('dice qué falta, en orden', () => {
    const base = { ...conteoNuevo('', HOY) };
    expect(queFaltaParaAbrirConteo(base, HOY)).toContain('finca');
    expect(queFaltaParaAbrirConteo({ ...base, localidadId: 'f1' }, HOY)).toContain('quién');
    expect(
      queFaltaParaAbrirConteo({ ...base, localidadId: 'f1', responsable: 'Ana', fecha: '2026-12-15' }, HOY),
    ).toContain('futura');
    expect(queFaltaParaAbrirConteo({ ...base, localidadId: 'f1', responsable: 'Ana' }, HOY)).toBe('');
  });

  it('manda los datos limpios o nada', () => {
    expect(datosDeConteo(conteoNuevo('Ana', HOY), HOY)).toBeNull();
    const datos = datosDeConteo(
      { localidadId: 'f1', fecha: HOY, alcance: 'potrero', responsable: ' Ana ', observaciones: ' ' },
      HOY,
    );
    expect(datos).toEqual({
      localidadId: 'f1',
      fecha: HOY,
      alcance: 'potrero',
      responsable: 'Ana',
      jornadaId: null,
      observaciones: null,
    });
  });
});
