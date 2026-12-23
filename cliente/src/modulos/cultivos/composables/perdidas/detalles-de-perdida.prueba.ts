import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Perdida } from '../../servicios/perdidas.api';
import {
  loPerdido,
  numeroDePerdida,
  resumenDeAnulacionDePerdida,
  resumenDePerdida,
  tituloDePerdida,
} from './detalles-de-perdida';

const perdida = (cambios: Partial<Perdida> = {}): Perdida => ({
  id: 'p1',
  anio: 2026,
  numero: 2,
  cicloId: 'c1',
  cicloCodigo: 'MAIZ-26',
  localidadId: 'l1',
  fecha: '2026-12-01',
  causa: 'granizo',
  detalle: null,
  superficieAfectadaM2: '6988.00',
  porcentaje: '30.00',
  monto: null,
  soporte: 'ninguno',
  referenciaDelSoporte: null,
  estado: 'vigente',
  motivoDeAnulacion: null,
  tieneActa: false,
  parcelas: [{ parcelaId: 'x', parcelaCodigo: 'A-1', superficieM2: '6988.00' }],
  avisos: [],
  ...cambios,
});

describe('detalles de la pérdida', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el título dice la causa y el número', () => {
    expect(numeroDePerdida(perdida())).toBe('2026-2');
    expect(tituloDePerdida(perdida())).toBe('Granizo 2026-2');
  });

  it('lo perdido es el monto si hay, y si no, el porcentaje', () => {
    expect(loPerdido(perdida())).toBe('30.00 % del costo del ciclo');
    expect(loPerdido(perdida({ monto: '1500.00' }))).toMatch(/1,?500/);
    expect(loPerdido(perdida({ porcentaje: null }))).toBeNull();
  });

  it('el resumen suma el detalle y el motivo de la anulación solo si existen', () => {
    const etiquetas = (p: Perdida) => resumenDePerdida(p).map(({ etiqueta }) => etiqueta);
    expect(etiquetas(perdida())).not.toContain('Qué pasó');
    expect(etiquetas(perdida({ detalle: 'Cayó piedra', estado: 'anulada' }))).toEqual(
      expect.arrayContaining(['Qué pasó', 'Motivo de la anulación']),
    );
  });

  it('dice si tiene documento escaneado', () => {
    const escaneado = (tieneActa: boolean) =>
      resumenDePerdida(perdida({ tieneActa })).find(({ etiqueta }) => etiqueta === 'Documento escaneado')?.valor;
    expect(escaneado(true)).toBe('Sí');
    expect(escaneado(false)).toBe('No');
  });

  it('antes de anular dice que el costo vuelve al ciclo', () => {
    expect(resumenDeAnulacionDePerdida(perdida())).toMatch(/vuelve al ciclo/);
    expect(resumenDeAnulacionDePerdida(perdida({ tieneActa: true }))).toMatch(/documento escaneado\.$/);
  });
});
