import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FiestaLocal } from '../../servicios/fiestas-locales.api';
import { ordenarFiestas, textoDeCuando } from './detalles-de-fiesta-local';
import { datosDeFiestaLocal, edicionDe, opcionesDeLocalidades, avisoDeReemplazo } from './edicion-de-fiesta-local';

// Las fechas leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const feria: FiestaLocal = {
  id: 'f-1',
  localidadId: 'l-1',
  localidadNombre: 'Finca El Carmen',
  nombre: 'Feria patronal',
  repeticion: 'anual',
  mes: 8,
  dia: 15,
  fecha: null,
  medioDia: false,
  activo: true,
};

describe('fiestas locales', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeFiestaLocal(edicionDe(feria))).toEqual({
      localidadId: 'l-1',
      nombre: 'Feria patronal',
      repeticion: 'anual',
      mes: 8,
      dia: 15,
      fecha: null,
      medioDia: false,
      activo: true,
    });
  });

  it('una fiesta de una sola fecha no manda mes ni día', () => {
    const edicion = { ...edicionDe(feria), repeticion: 'unica' as const, fecha: '2026-04-03' };
    expect(datosDeFiestaLocal(edicion)).toMatchObject({ mes: null, dia: null, fecha: '2026-04-03' });
  });

  it('una fiesta anual no manda la fecha que quedó escrita', () => {
    const edicion = { ...edicionDe(feria), fecha: '2026-04-03' };
    expect(datosDeFiestaLocal(edicion)).toMatchObject({ mes: 8, dia: 15, fecha: null });
  });

  it('dice cuándo cae', () => {
    expect(textoDeCuando(feria)).toBe('15 de agosto, todos los años');
    expect(textoDeCuando({ ...feria, repeticion: 'anual', mes: null, dia: null })).toBe('—');
  });

  it('ordena por localidad y por nombre', () => {
    const otra = { ...feria, id: 'f-2', localidadNombre: 'Aldea Norte', nombre: 'Zeta' };
    const primera = { ...feria, id: 'f-3', nombre: 'Aurora' };
    expect(ordenarFiestas([feria, otra, primera]).map((f) => f.id)).toEqual(['f-2', 'f-3', 'f-1']);
  });

  it('las localidades salen por nombre y se conserva la de la fiesta aunque no se vea la lista', () => {
    const edicion = edicionDe(feria);
    const opciones = opcionesDeLocalidades(
      [
        { id: 'l-2', nombre: 'Zona 1', activo: true },
        { id: 'l-3', nombre: 'Aldea', activo: false },
      ],
      edicion,
    );
    expect(opciones.map((o) => o.texto)).toEqual(['Elija una localidad', 'Finca El Carmen', 'Zona 1']);
  });
});

describe('aviso de la fecha única que reemplaza la feria', () => {
  const feria = {
    id: 'f-1',
    localidadId: 'l-1',
    localidadNombre: 'La finca',
    nombre: 'Feria patronal',
    repeticion: 'anual' as const,
    mes: 12,
    dia: 8,
    fecha: null,
    medioDia: false,
    activo: true,
  };
  const nueva = { ...edicionDe(), localidadId: 'l-1', repeticion: 'unica' as const, fecha: '2026-12-11' };

  it('dice qué fiesta anual deja de pagarse ese año', () => {
    const aviso = avisoDeReemplazo(nueva, [feria], '2026-11-01');

    expect(aviso).toContain('«Feria patronal» (8 de diciembre)');
    expect(aviso).toContain('ese año no se pagará');
  });

  it('si la fiesta anual ya pasó, no dice que lo pagado se pierde', () => {
    const aviso = avisoDeReemplazo(nueva, [feria], '2026-12-28');

    expect(aviso).toContain('lo que una planilla aprobada ya pagó por ella no cambia');
    expect(aviso).not.toContain('ese año no se pagará');
  });

  it('no avisa en otra localidad, en la misma fecha, con la feria inactiva ni en una anual', () => {
    expect(avisoDeReemplazo({ ...nueva, localidadId: 'l-2' }, [feria])).toBeNull();
    expect(avisoDeReemplazo({ ...nueva, fecha: '2026-12-08' }, [feria])).toBeNull();
    expect(avisoDeReemplazo(nueva, [{ ...feria, activo: false }])).toBeNull();
    expect(avisoDeReemplazo({ ...nueva, repeticion: 'anual' }, [feria])).toBeNull();
  });
});
