import { describe, expect, it } from 'vitest';
import type { Cuadrilla } from '../../servicios/cuadrillas.api';
import {
  ayudaDelGrupoDePago,
  cuadrillaNueva,
  datosDeCuadrilla,
  edicionDeCuadrilla,
  motivosMientrasSeLlena,
  pideTarifaDesde,
} from './edicion-de-cuadrilla';

const escrita = () => ({
  ...cuadrillaNueva('2026-12-01'),
  nombre: ' Carga norte ',
  localidadId: 'loc',
  grupoDePagoId: 'grupo',
  puestoId: 'puesto',
  contratistaTerceroId: 'tercero',
  contratoEscrito: true,
  mediosPropios: true,
  empresaDirigeElTrabajo: false,
  documentoDeCobro: 'factura' as const,
  tarifaDiaria: '100',
});

describe('edición de una cuadrilla', () => {
  it('una propia no manda nada del contratista', () => {
    const datos = datosDeCuadrilla({ ...escrita(), clase: 'propia' }, true);
    expect(datos).toMatchObject({ nombre: 'Carga norte', grupoDePagoId: 'grupo', puestoId: 'puesto' });
    expect(datos).toMatchObject({ contratistaTerceroId: null, contratoEscrito: null, tarifaDiaria: null });
  });

  it('una de contratista no manda grupo ni puesto, y las tarifas solo de quien ve montos', () => {
    const edicion = { ...escrita(), clase: 'contratista' as const };
    expect(datosDeCuadrilla(edicion, true)).toMatchObject({ grupoDePagoId: null, puestoId: null, tarifaDiaria: '100' });
    expect(datosDeCuadrilla(edicion, false).tarifaDiaria).toBeNull();
  });

  it('la ayuda del grupo dice si la planilla se detiene o se puede aprobar con motivo', () => {
    expect(ayudaDelGrupoDePago('bloquear')).toContain('no se aprueba');
    expect(ayudaDelGrupoDePago('avisar')).toContain('se puede aprobar');
  });

  it('avisa del posible intermediario mientras se llena', () => {
    const edicion = { ...escrita(), clase: 'contratista' as const, empresaDirigeElTrabajo: true };
    expect(motivosMientrasSeLlena(edicion)).toEqual(['sin número patronal', 'la empresa dirige el trabajo']);
    expect(motivosMientrasSeLlena({ ...edicion, clase: 'propia' })).toEqual([]);
  });

  it('pide «desde cuándo» solo si cambia una tarifa y ya hay jornadas', () => {
    const guardada = {
      clase: 'contratista',
      ultimaJornada: '2026-11-30',
      tarifaDiaria: '100.00',
      tarifaPorUnidad: null,
    } as Cuadrilla;
    const edicion = { ...edicionDeCuadrilla(guardada), tarifaDiaria: '100' };
    expect(pideTarifaDesde(edicion, guardada)).toBe(false);
    expect(pideTarifaDesde({ ...edicion, tarifaDiaria: '110' }, guardada)).toBe(true);
    expect(pideTarifaDesde({ ...edicion, tarifaDiaria: '110' }, { ...guardada, ultimaJornada: null })).toBe(false);
  });
});
