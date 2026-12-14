import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OcupanteDelPuesto } from '../../servicios/puestos.api';
import {
  aplicacionAbierta,
  aplicacionCerrada,
  alternarCondicion,
  datosDeAplicacion,
  elegirTodas,
  resumenDeAplicacion,
} from './edicion-de-aplicacion';

const ocupante = (id: string, ajustada: boolean) => ({ condicion: { id, ajustada } }) as unknown as OcupanteDelPuesto;
const vigentes = [ocupante('c1', false), ocupante('c2', true)];

describe('aplicar el puesto a condiciones vigentes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('abre con las no ajustadas marcadas', () => {
    expect(aplicacionAbierta(vigentes)).toMatchObject({ abierta: true, elegidas: ['c1'] });
  });

  it('marca y desmarca una condición, o todas', () => {
    const edicion = { ...aplicacionCerrada(), elegidas: ['c1'] };
    expect(alternarCondicion(edicion, 'c2')).toEqual(['c1', 'c2']);
    expect(alternarCondicion(edicion, 'c1')).toEqual([]);
    expect(elegirTodas(vigentes, true)).toEqual(['c1', 'c2']);
    expect(elegirTodas(vigentes, false)).toEqual([]);
  });

  it('sin condiciones elegidas pide elegir', () => {
    expect(resumenDeAplicacion(aplicacionCerrada(), vigentes)).toContain('al menos una');
  });

  it('avisa que las ajustadas pierden sus ajustes', () => {
    const edicion = { ...aplicacionCerrada(), vigenteDesde: '2026-12-15', elegidas: ['c1', 'c2'] };
    const resumen = resumenDeAplicacion(edicion, vigentes);
    expect(resumen).toContain('2 condiciones');
    expect(resumen).toContain('perderá esos ajustes');
  });

  it('manda la clave de idempotencia con lo elegido', () => {
    const edicion = { ...aplicacionCerrada(), vigenteDesde: '2026-12-15', elegidas: ['c1'] };
    expect(datosDeAplicacion(edicion, 'clave')).toMatchObject({ condicionIds: ['c1'], claveDeIdempotencia: 'clave' });
  });
});
