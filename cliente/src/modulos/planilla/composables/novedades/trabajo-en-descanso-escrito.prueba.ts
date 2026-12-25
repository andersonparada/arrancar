import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import type { Novedad } from '../../servicios/novedades.api';
import * as edicion from './edicion-de-trabajo-en-descanso';
import { textoDeNovedad } from './texto-de-novedad';

const periodo = { desde: '2027-02-01', hasta: '2027-02-28' };
const escrito = { abierta: true, fecha: '2027-02-14', horas: '8', personas: ['ana'] };
const HOY = '2027-03-31';

beforeEach(() => setActivePinia(createPinia()));

describe('anotar a mano el trabajo en descanso o asueto', () => {
  it('pide día del período, horas bien escritas y al menos una persona', () => {
    expect(edicion.problemasEnDescanso(escrito, periodo, HOY)).toEqual({});
    const mal = { ...escrito, fecha: '2027-03-01', horas: '', personas: [] };
    expect(Object.keys(edicion.problemasEnDescanso(mal, periodo, HOY))).toEqual(['fecha', 'horas', 'personas']);
  });

  it('no acepta un día que todavía no llega', () => {
    expect(edicion.problemasEnDescanso(escrito, periodo, '2027-02-13').fecha).toContain('todavía no llega');
    expect(edicion.problemasEnDescanso(escrito, periodo, '2027-02-14')).toEqual({});
  });

  it('arma la novedad de la clase con el concepto de sistema', () => {
    const concepto = { id: 'c', activo: true, claveDeSistema: 'trabajo_en_descanso_o_asueto' } as Concepto;

    expect(edicion.conceptoEnDescanso([concepto])?.id).toBe('c');
    expect(edicion.conceptoEnDescanso([])).toBeNull();
    expect(edicion.novedadEnDescanso(escrito, { trabajadorId: 'ana', conceptoId: 'c' })).toEqual({
      trabajadorId: 'ana',
      fecha: '2027-02-14',
      clase: 'horas_en_descanso_o_asueto',
      conceptoId: 'c',
      cantidad: '8',
    });
  });

  it('se nombra en la lista de novedades', () => {
    const novedad = { clase: 'horas_en_descanso_o_asueto', cantidad: '8' } as Novedad;

    expect(textoDeNovedad(novedad, String)).toBe('Trabajo en descanso o asueto (horas) · 8');
  });
});
