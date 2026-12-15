import { describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import {
  filasConCambios,
  filasDeAsistencia,
  marcarATodas,
  novedadesDeAsistencia,
  resumenDeAsistencia,
  sinMarcar,
} from './edicion-de-asistencia';
import type { ConceptosDeCaptura } from './novedades-de-captura';

const trabajador = (id: string, nombre: string, datos: Partial<Trabajador> = {}) =>
  ({ id, nombre, activo: true, grupoDePagoId: 'g1', localidadId: 'l1', ...datos }) as Trabajador;

const conceptos: ConceptosDeCaptura = { dia: 'c-dia', horas: 'c-h', unidades: null, motivoDeAusencia: 'injustificada' };
const filtro = { grupoDePagoId: 'g1', localidadId: null };

describe('filasDeAsistencia', () => {
  const trabajadores = [
    trabajador('2', 'Zoila'),
    trabajador('1', 'Ana'),
    trabajador('3', 'Inactivo', { activo: false }),
    trabajador('4', 'Otro grupo', { grupoDePagoId: 'g2' }),
    trabajador('5', 'Otra finca', { localidadId: 'l2' }),
  ];

  it('toma a los activos del grupo, por nombre', () => {
    expect(filasDeAsistencia({ trabajadores, registradas: [] }, filtro).map((f) => f.nombre)).toEqual([
      'Ana',
      'Otra finca',
      'Zoila',
    ]);
  });

  it('con localidad deja solo a quienes son de ella', () => {
    const filas = filasDeAsistencia({ trabajadores, registradas: [] }, { ...filtro, localidadId: 'l1' });
    expect(filas.map((f) => f.nombre)).toEqual(['Ana', 'Zoila']);
  });

  it('marca lo que ya está registrado ese día', () => {
    const registradas = [{ trabajadorId: '1', estado: 'vigente', clase: 'dias', cantidad: '0.50' }] as Novedad[];
    const filas = filasDeAsistencia({ trabajadores, registradas }, filtro);
    expect(filas.find((f) => f.trabajadorId === '1')?.yaRegistrado).toBe('medio');
    expect(filas.find((f) => f.trabajadorId === '2')?.yaRegistrado).toBeNull();
  });
});

describe('captura de la asistencia', () => {
  const registradas = [{ trabajadorId: '1', estado: 'vigente', clase: 'dias', cantidad: '1.00' }] as Novedad[];
  const filas = filasDeAsistencia(
    { trabajadores: [trabajador('1', 'Ana'), trabajador('2', 'Beto'), trabajador('3', 'Carla')], registradas },
    filtro,
  );

  it('marcar a todas deja fuera a quien ya tiene registro', () => {
    marcarATodas(filas, 'dia');
    expect(filas.map((f) => f.marca)).toEqual([null, 'dia', 'dia']);
    expect(sinMarcar(filas)).toBe(0);
  });

  it('manda lo nuevo, con horas extra, y resume para confirmar', () => {
    const [, beto, carla] = filas;
    carla!.marca = 'ausencia';
    beto!.extras.horas = '2';
    const novedades = novedadesDeAsistencia(filas, { fecha: '2026-12-14', conceptos });
    expect(novedades.map((n) => `${n.trabajadorId}:${n.clase}`)).toEqual(['2:dias', '2:horas', '3:ausencia']);
    expect(resumenDeAsistencia(filas)).toBe('1 día completo, 1 falta');
    expect(filasConCambios(filas)).toHaveLength(2);
  });
});
