import { describe, expect, it } from 'vitest';
import type { Variedad } from '../../servicios/variedades.api';
import { datosDeVariedad, edicionDeVariedad, variedadesOrdenadas } from './edicion-de-variedad';

const variedad = (nombre: string, activo = true): Variedad => ({ id: nombre, cultivoId: 'c-1', nombre, activo });

describe('variedades del cultivo', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    const rubi = variedad('Rubí', false);
    expect(datosDeVariedad(edicionDeVariedad(rubi))).toEqual({ nombre: 'Rubí', activo: false });
    expect(edicionDeVariedad(rubi).id).toBe(rubi.id);
  });

  it('una variedad nueva empieza activa y sin id', () => {
    expect(edicionDeVariedad()).toEqual({ abierta: true, id: null, nombre: '', activo: true });
  });

  it('el nombre se manda sin espacios sobrantes', () => {
    expect(datosDeVariedad({ ...edicionDeVariedad(), nombre: '  Maradol ' }).nombre).toBe('Maradol');
  });

  it('se ordenan por nombre y las inactivas van al final', () => {
    const nombres = variedadesOrdenadas([variedad('Zorro'), variedad('Álamo', false), variedad('Burley')]).map(
      (v) => v.nombre,
    );
    expect(nombres).toEqual(['Burley', 'Zorro', 'Álamo']);
  });
});
