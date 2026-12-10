import { describe, expect, it } from 'vitest';
import {
  avisosDeContrato,
  type CondicionParaAvisosDeContrato,
  type RelacionParaAvisosDeContrato,
} from './avisos-de-contrato.js';

type Relacion = RelacionParaAvisosDeContrato & { id: string };

const relacion = (cambios: Partial<Relacion> = {}): Relacion => ({
  id: 'r1',
  fechaDeInicio: '2026-03-02',
  antiguedadDesde: '2026-03-02',
  tipoDeContrato: 'indefinido',
  contratoEscrito: true,
  fechaDeCelebracion: '2026-03-02',
  fechaDeEnvioADgt: '2026-03-10',
  constanciaVerbalEntregadaEn: null,
  fechaDeFin: null,
  naturalezaDelPuesto: 'permanente',
  conNovedadesTrasElPlazo: false,
  ...cambios,
});

const condicion = (cambios: Partial<CondicionParaAvisosDeContrato> = {}): CondicionParaAvisosDeContrato => ({
  fechaDeEnvioADgt: null,
  vigenteDesde: '2026-03-02',
  relacionId: 'r1',
  puestoId: 'p1',
  salarioBase: '4000.00',
  jornada: 'diurna',
  actividad: 'no_agricola',
  claseDeTrabajo: 'intelectual',
  ...cambios,
});

const avisos = (relaciones: Relacion[], condiciones = [condicion()], hoy = '2026-04-01') =>
  avisosDeContrato({ relaciones, condiciones }, { hoy, diasMaxContratoVerbal: 60 });

describe('avisos del contrato (§23.3)', () => {
  it('un contrato escrito, enviado a la DGT y sin cambios no avisa nada', () => {
    expect(avisos([relacion()])).toEqual([]);
  });

  it('un contrato escrito sin enviar avisa pasados 15 días de su celebración, no antes', () => {
    const sinEnviar = relacion({ fechaDeEnvioADgt: null });

    expect(avisos([sinEnviar], [condicion()], '2026-03-17')).toEqual([]);
    expect(avisos([sinEnviar], [condicion()], '2026-03-18')).toEqual(['contrato_sin_enviar_a_dgt']);
  });

  it('un contrato a plazo con labor permanente o con novedades tras el plazo es un posible contrato indefinido', () => {
    const aPlazo = relacion({ tipoDeContrato: 'plazo_fijo' });

    expect(avisos([aPlazo])).toEqual(['posible_contrato_indefinido']);
    expect(avisos([{ ...aPlazo, naturalezaDelPuesto: 'temporal' }])).toEqual([]);
    expect(avisos([{ ...aPlazo, naturalezaDelPuesto: 'temporal', conNovedadesTrasElPlazo: true }])).toEqual([
      'posible_contrato_indefinido',
    ]);
  });

  it('el contrato verbal sin constancia avisa; con ella no', () => {
    const verbal = relacion({ contratoEscrito: false, fechaDeCelebracion: null, fechaDeEnvioADgt: null });
    const agricola = condicion({ actividad: 'agricola' });

    expect(avisos([verbal], [agricola])).toEqual(['contrato_verbal_sin_constancia']);
    expect(avisos([{ ...verbal, constanciaVerbalEntregadaEn: '2026-03-05' }], [agricola])).toEqual([]);
  });

  it('el contrato verbal de una labor que no es agrícola ni doméstica avisa pasados los días de la ley', () => {
    const verbal = relacion({ contratoEscrito: false, fechaDeCelebracion: null, fechaDeEnvioADgt: null });
    const constancia = { constanciaVerbalEntregadaEn: '2026-03-05' };

    expect(avisos([{ ...verbal, ...constancia }], [condicion()], '2026-04-01')).toEqual([]);
    expect(avisos([{ ...verbal, ...constancia }], [condicion()], '2026-05-15')).toEqual([
      'contrato_verbal_no_permitido',
    ]);
  });

  it('una modificación de salario en un contrato escrito sin enviar a la DGT avisa pasados 15 días', () => {
    const condiciones = [condicion(), condicion({ vigenteDesde: '2026-05-01', salarioBase: '4500.00' })];

    expect(avisos([relacion()], condiciones, '2026-05-10')).toEqual([]);
    expect(avisos([relacion()], condiciones, '2026-05-20')).toEqual(['modificacion_sin_enviar_a_dgt']);
    const enviada = [condiciones[0]!, { ...condiciones[1]!, fechaDeEnvioADgt: '2026-05-05' }];
    expect(avisos([relacion()], enviada, '2026-05-20')).toEqual([]);
  });

  it('la antigüedad que corre desde el inicio con una relación anterior queda por revisar', () => {
    const anterior = relacion({
      id: 'r0',
      fechaDeInicio: '2025-01-10',
      antiguedadDesde: '2025-01-10',
      fechaDeFin: '2025-06-30',
    });

    expect(avisos([relacion(), anterior])).toEqual(['antiguedad_por_revisar']);
    expect(avisos([relacion({ antiguedadDesde: '2025-01-10' }), anterior])).toEqual([]);
  });
});
