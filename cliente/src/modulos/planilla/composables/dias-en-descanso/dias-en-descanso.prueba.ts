import { describe, expect, it } from 'vitest';
import type { FechaEnDescanso } from '../../servicios/revision.api';
import {
  arregloDe,
  arregloDeDiaComun,
  botonDeRecargo,
  edicionDe,
  personasDe,
  avisoDelArreglo,
} from './dias-en-descanso';

const persona = (trabajadorId: string, seCorrigeEn: 'jornada' | null = null) => ({
  trabajadorId,
  nombre: trabajadorId,
  horas: '8.00',
  medioAsueto: false,
  seCorrigeEn,
});

const fecha: FechaEnDescanso = {
  fecha: '2026-12-08',
  esAsueto: true,
  personas: [persona('ana'), persona('beto'), persona('carla', 'jornada')],
};

describe('días comunes en asueto o descanso', () => {
  it('vienen todos marcados, con sus horas y el motivo escrito', () => {
    expect(edicionDe(fecha)).toMatchObject({
      elegidas: ['ana', 'beto', 'carla'],
      horas: { ana: '8.00' },
      motivo: 'Trabajó en día de descanso o asueto.',
    });
  });

  it('el recargo y «No trabajó» dejan fuera lo que se corrige en su jornada', () => {
    const edicion = edicionDe(fecha);

    expect(personasDe(fecha, edicion, 'pagar_con_recargo')).toHaveLength(2);
    expect(personasDe(fecha, edicion, 'descanso_otro_dia')).toHaveLength(3);
  });

  it('manda las horas escritas solo al pagar, y el otro día solo al moverlo', () => {
    const edicion = { ...edicionDe(fecha), elegidas: ['ana'], horas: { ana: '4' }, motivo: ' ' };

    expect(arregloDe(fecha, edicion, 'pagar_con_recargo')).toEqual({
      accion: 'pagar_con_recargo',
      fecha: '2026-12-08',
      motivo: 'Trabajó en día de descanso o asueto.',
      personas: [{ trabajadorId: 'ana', horas: '4' }],
    });
    expect(arregloDe(fecha, { ...edicion, otroDia: '2026-12-09' }, 'descanso_otro_dia')).toMatchObject({
      otroDia: '2026-12-09',
      personas: [{ trabajadorId: 'ana', horas: null }],
    });
  });

  it('el botón dice a cuántas se paga', () => {
    expect(botonDeRecargo(1)).toBe('Pagar con recargo a 1 persona');
    expect(botonDeRecargo(12)).toBe('Pagar con recargo a las 12');
  });
});

describe('recargos que quedaron en un día común', () => {
  it('vuelve día común a todos los que se resuelven desde la planilla', () => {
    const conRecargo = {
      fecha: '2026-12-09',
      personas: [
        { trabajadorId: 'ana', nombre: 'Ana', horas: '8.00', seCorrigeEn: null },
        { trabajadorId: 'carla', nombre: 'Carla', horas: '8.00', seCorrigeEn: 'dia' as const },
      ],
    };

    expect(arregloDeDiaComun(conRecargo)).toMatchObject({
      accion: 'volver_dia_comun',
      fecha: '2026-12-09',
      personas: [{ trabajadorId: 'ana', horas: null }],
    });
  });
});

describe('lo que se dice al terminar de resolver (QA-17)', () => {
  it('sin nadie pendiente, es un éxito', () => {
    expect(avisoDelArreglo({ resueltas: 2 }).tipo).toBe('exito');
  });

  it('con alguien que no se pudo, dice cuántas sí, quién falta y por qué', () => {
    const sinResolver = [{ trabajadorId: '1', nombre: 'Dino Paz', motivo: 'Anule sus horas en «Novedades».' }];

    expect(avisoDelArreglo({ resueltas: 2, sinResolver })).toEqual({
      tipo: 'error',
      mensaje:
        'Se resolvieron 2 personas; calcule de nuevo la planilla. Falta: Dino Paz: Anule sus horas en «Novedades».',
    });
  });
});
