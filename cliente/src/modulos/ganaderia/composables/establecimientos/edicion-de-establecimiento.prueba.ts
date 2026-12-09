import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosEstablecimiento, Establecimiento } from '../../servicios/establecimientos.api';
import { detallesDeEstablecimiento, ordenarPorFinca } from './detalles-de-establecimiento';
import { datosDeEstablecimiento, edicionDe, exigeTitular } from './edicion-de-establecimiento';

const datos: DatosEstablecimiento = {
  localidadId: 'finca-1',
  cue: '1234567890123',
  inscritoEnMaga: true,
  fechaDeInscripcion: '2026-01-15',
  georreferenciadoAnteSat: false,
  tenencia: 'arrendada',
  titularId: null,
  titular: 'Don Pedro Ruiz',
  especies: ['bovino', 'bubalino'],
  observaciones: 'Una nota de prueba.',
};
const establecimiento: Establecimiento = { id: 'registro-1', localidadNombre: 'La Esperanza', ...datos };

beforeEach(() => setActivePinia(createPinia()));

describe('ventana de establecimientos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeEstablecimiento(edicionDe(establecimiento))).toEqual(datos);
    expect(edicionDe(establecimiento).id).toBe(establecimiento.id);
  });

  it('un registro nuevo empieza sin id, sin finca y con las especies habilitadas marcadas', () => {
    expect(edicionDe(undefined, ['bovino'])).toMatchObject({
      abierta: true,
      id: null,
      localidadId: null,
      especies: ['bovino'],
      tenencia: 'propia',
    });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeEstablecimiento(edicionDe())).toMatchObject({
      cue: null,
      fechaDeInscripcion: null,
      titularId: null,
      titular: null,
      observaciones: null,
    });
  });

  it('con un tercero elegido no manda el nombre escrito del titular', () => {
    const edicion = { ...edicionDe(establecimiento), titularId: 'tercero-1' };
    expect(datosDeEstablecimiento(edicion)).toMatchObject({ titularId: 'tercero-1', titular: null });
  });

  it('sin inscripción en el MAGA no manda la fecha de inscripción', () => {
    const edicion = { ...edicionDe(establecimiento), inscritoEnMaga: false };
    expect(datosDeEstablecimiento(edicion).fechaDeInscripcion).toBeNull();
  });

  it('solo la finca propia puede quedar sin titular', () => {
    expect(exigeTitular('propia')).toBe(false);
    expect(exigeTitular('arrendada')).toBe(true);
    expect(exigeTitular('ajena')).toBe(true);
  });

  it('la tarjeta dice las especies, la inscripción y la tenencia en palabras', () => {
    const detalles = detallesDeEstablecimiento(establecimiento);
    expect(detalles.find((detalle) => detalle.etiqueta === 'Especies')?.valor).toBe('Bovinos, Búfalos');
    expect(detalles.find((detalle) => detalle.etiqueta === 'Tenencia')?.valor).toBe('Arrendada');
    expect(detalles.find((detalle) => detalle.etiqueta === 'Inscrito en el MAGA')?.valor).toMatch(/^Sí, desde/);
  });

  it('lista las fincas por nombre', () => {
    const otra = { ...establecimiento, id: 'registro-2', localidadNombre: 'Aguacate' };
    expect(ordenarPorFinca([establecimiento, otra]).map((registro) => registro.localidadNombre)).toEqual([
      'Aguacate',
      'La Esperanza',
    ]);
  });
});
