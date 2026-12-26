import { describe, expect, it } from 'vitest';
import { fechaDeOcurrencia, type ContextoDeReglas, type EventoParaRegla, type PlanDeHecho } from './plan-de-hecho.js';
import { planDesdeElInicio } from './plan-desde-el-inicio.js';

const ARMADA = new Date('2026-07-05T12:00:00Z');
const contexto = (aperturaArmada: boolean): ContextoDeReglas => ({
  fechaDeInicio: '2026-07-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: aperturaArmada ? ARMADA : null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
});

const partida = (fechaDelHecho: string): PlanDeHecho => ({
  tipo: 'partida',
  partida: {
    fechaDelHecho,
    glosa: 'Factura',
    origen: { modulo: 'libro-de-compras.documentos', documentoId: 'd' },
    lineas: [],
  },
});

const evento = (ocurridoEn: string): EventoParaRegla => ({
  id: 'e',
  nombre: 'x.y',
  version: 1,
  datos: {},
  ocurridoEn: new Date(ocurridoEn),
});
const TARDE = evento('2026-07-10T00:00:00Z');
const ANTES = evento('2026-07-02T00:00:00Z');

describe('planDesdeElInicio', () => {
  it('lo de la fecha de inicio en adelante queda igual', () => {
    const plan = partida('2026-07-01');
    expect(planDesdeElInicio(plan, contexto(true), TARDE)).toBe(plan);
  });

  it('una partida anterior al inicio, con la apertura ya armada, se contabiliza con la fecha de inicio', () => {
    const plan = planDesdeElInicio(partida('2026-06-20'), contexto(true), TARDE);
    expect(plan).toMatchObject({ tipo: 'partida', partida: { fechaDelHecho: '2026-07-01', glosa: 'Factura' } });
  });

  it('una partida anterior al inicio de un evento ocurrido antes de armar la apertura queda anterior al inicio', () => {
    expect(planDesdeElInicio(partida('2026-06-20'), contexto(true), ANTES)).toBeNull();
  });

  it('una partida anterior al inicio, sin la apertura armada, queda anterior al inicio (la apertura la recoge)', () => {
    expect(planDesdeElInicio(partida('2026-06-20'), contexto(false), TARDE)).toBeNull();
  });

  it('una cancelación anterior al inicio sigue igual: solo deshará la partida vigente del origen', () => {
    const cancelacion: PlanDeHecho = {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-06-20',
        origen: { modulo: 'm', documentoId: 'd' },
        cancelacion: { forma: 'cancelar', sinVeto: false },
        motivo: 'x',
      },
    };
    expect(planDesdeElInicio(cancelacion, contexto(true), TARDE)).toBe(cancelacion);
  });

  describe('una corrección', () => {
    const cancelacion = {
      fechaDelHecho: '2026-06-20',
      origen: { modulo: 'm', documentoId: 'd' },
      cancelacion: { forma: 'cancelar', sinVeto: true },
      motivo: 'x',
    } as const;
    const correccion = (fecha: string): PlanDeHecho => ({
      tipo: 'correccion',
      cancelacion,
      partida: { fechaDelHecho: fecha, glosa: 'Nota', origen: cancelacion.origen, lineas: [] },
    });

    it('con la fecha nueva desde el inicio queda igual', () => {
      const plan = correccion('2026-07-15');
      expect(planDesdeElInicio(plan, contexto(true), TARDE)).toBe(plan);
    });

    it('con la fecha nueva anterior al inicio y registrada tarde, la partida nueva va con la fecha de inicio', () => {
      expect(planDesdeElInicio(correccion('2026-06-20'), contexto(true), TARDE)).toMatchObject({
        tipo: 'correccion',
        partida: { fechaDelHecho: '2026-07-01' },
      });
    });

    it('con la fecha nueva anterior al inicio y sin registro tardío solo deshace lo anterior', () => {
      expect(planDesdeElInicio(correccion('2026-06-20'), contexto(true), ANTES)).toEqual({
        tipo: 'cancelacion',
        cancelacion,
      });
    });
  });
});

describe('fechaDeOcurrencia', () => {
  it('es el día de Guatemala: lo ocurrido de noche no pasa al día siguiente', () => {
    expect(fechaDeOcurrencia(evento('2026-12-26T05:23:00Z'))).toBe('2026-12-25');
  });
});
