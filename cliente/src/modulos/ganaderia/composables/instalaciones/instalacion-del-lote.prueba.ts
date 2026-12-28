import { describe, expect, it } from 'vitest';
import type { InstalacionParaElegir } from '../../servicios/catalogos.api';
import { avisoAlElegir, opcionesDeInstalacion, type LoteParaUbicar } from './instalacion-del-lote';
import { avisoDeCapacidad, textoDeOcupacion } from './ocupacion';

const corral: InstalacionParaElegir = {
  id: 'corral',
  nombre: 'Corral 1',
  localidadId: 'finca',
  tipo: 'galpon',
  capacidad: 10,
  cabezas: 8,
};
const lote: LoteParaUbicar = { localidadId: 'finca', instalacionId: null, instalacionGuardada: null, cabezas: 0 };

describe('instalación del lote', () => {
  it('una finca sin instalaciones no ofrece el campo', () => {
    expect(opcionesDeInstalacion([corral], { ...lote, localidadId: 'otra' })).toEqual([]);
    expect(opcionesDeInstalacion([], lote)).toEqual([]);
  });

  it('ofrece las de su finca y la que ya tiene, aunque esté inactiva', () => {
    const opciones = opcionesDeInstalacion([corral], {
      ...lote,
      instalacionGuardada: { id: 'vieja', nombre: 'Galpón viejo' },
    });

    expect(opciones.map((opcion) => opcion.valor)).toEqual([null, 'corral', 'vieja']);
  });

  it('cada opción dice nombre, tipo y ocupación; sin capacidad, solo las cabezas', () => {
    const porqueriza = { ...corral, id: 'p', nombre: 'P1', tipo: 'porqueriza' as const, capacidad: null, cabezas: 1 };

    const textos = opcionesDeInstalacion([corral, porqueriza], lote).map((opcion) => opcion.texto);

    expect(textos.slice(1)).toEqual(['Corral 1 · Galpón · 8 de 10 cabezas', 'P1 · Porqueriza · 1 cabeza']);
  });

  it('avisa si con el lote ya no cabrían, sin contarlo dos veces', () => {
    const con = { ...lote, instalacionId: 'corral', cabezas: 5 };

    expect(avisoAlElegir([corral], con)).toContain('13 cabezas y caben 10');
    expect(avisoAlElegir([corral], { ...con, instalacionGuardada: { id: 'corral', nombre: 'Corral 1' } })).toBeNull();
  });

  it('sin capacidad anotada no avisa', () => {
    expect(avisoDeCapacidad({ capacidad: null, cabezas: 100 })).toBeNull();
    expect(textoDeOcupacion({ capacidad: null, cabezas: 1 })).toBe('1 cabeza');
    expect(textoDeOcupacion({ capacidad: 50, cabezas: 30 })).toBe('30 de 50 cabezas');
  });
});
