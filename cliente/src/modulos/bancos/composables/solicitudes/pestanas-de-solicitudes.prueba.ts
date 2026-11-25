import { describe, expect, it } from 'vitest';
import type { Solicitud } from '../../servicios/solicitudes.api';
import {
  conLasAprobablesPrimero,
  filtroDePestana,
  pestanaTrasLaTecla,
  totalDePaginas,
} from './pestanas-de-solicitudes';

const solicitud = (id: string, puedeAprobar: boolean) => ({ id, puedeAprobar }) as Solicitud;

describe('filtroDePestana', () => {
  it('cada pestaña pide lo suyo al servidor', () => {
    expect(filtroDePestana('pendientes', 1)).toEqual({ estado: 'solicitada', pagina: 1 });
    expect(filtroDePestana('mias', 2)).toEqual({ soloMias: true, pagina: 2 });
    expect(filtroDePestana('sin-referencia', 1)).toEqual({ estado: 'aprobada', sinReferencia: true, pagina: 1 });
    expect(filtroDePestana('todas', 3)).toEqual({ pagina: 3 });
  });
});

describe('conLasAprobablesPrimero', () => {
  it('sube las que se pueden aprobar y respeta el orden de cada grupo', () => {
    const lista = [solicitud('a', false), solicitud('b', true), solicitud('c', false), solicitud('d', true)];
    expect(conLasAprobablesPrimero(lista).map((s) => s.id)).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('totalDePaginas', () => {
  it('siempre hay al menos una', () => {
    expect(totalDePaginas(0, 50)).toBe(1);
    expect(totalDePaginas(50, 50)).toBe(1);
    expect(totalDePaginas(51, 50)).toBe(2);
  });
});

describe('pestanaTrasLaTecla', () => {
  it('las flechas dan la vuelta, Inicio y Fin van a los extremos y otras teclas no navegan', () => {
    expect(pestanaTrasLaTecla('todas', 'ArrowRight')).toBe('pendientes');
    expect(pestanaTrasLaTecla('pendientes', 'ArrowLeft')).toBe('todas');
    expect(pestanaTrasLaTecla('mias', 'Home')).toBe('pendientes');
    expect(pestanaTrasLaTecla('mias', 'End')).toBe('todas');
    expect(pestanaTrasLaTecla('mias', 'a')).toBeNull();
  });
});
