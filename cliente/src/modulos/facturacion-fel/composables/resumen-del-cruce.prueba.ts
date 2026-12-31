import { describe, expect, it } from 'vitest';
import type { Solicitud } from '../servicios/solicitudes.api';
import { explicacionDe, grupoDe } from './estado-de-solicitud';
import { resumenDelCruce } from './resumen-del-cruce';

const revisar = { solicitudId: 's', documento: 'A-1', motivo: 'La SAT la tiene anulada.' };

describe('resumen del cruce con la SAT', () => {
  it('dice cuántas aceptó y cuántas hay que revisar', () => {
    expect(resumenDelCruce({ aceptadas: 1, porRevisar: [] })).toBe('Cruce con la SAT: 1 aceptada.');
    expect(resumenDelCruce({ aceptadas: 2, porRevisar: [revisar] })).toBe(
      'Cruce con la SAT: 2 aceptadas y 1 por revisar.',
    );
  });

  it('sin novedades dice qué hacer', () => {
    expect(resumenDelCruce({ aceptadas: 0, porRevisar: [] })).toContain('suba primero');
  });
});

describe('la rechazada por la SAT en la bandeja', () => {
  const rechazada = {
    ...{ estado: 'certificada', clase: 'documento', errorDeEntrega: null, puede: {} },
    ...{ aceptacion: 'rechazada', motivoDeLaSat: 'Establecimiento inactivo.' },
    recursoDueno: 'cuentas-por-cobrar.ventas',
  } as unknown as Solicitud;

  it('se queda en su grupo, con qué hacer, hasta que se pide la sustituta', () => {
    expect(grupoDe(rechazada)).toBe('sat');
    expect(explicacionDe(rechazada)).toContain('emitir la factura que la sustituye');
    expect(grupoDe({ ...rechazada, sustituida: true })).toBe('terminadas');
  });
});
