import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AnteriorAUnTraslado, AnulacionSinRetiro, SalidaAntesDeUnaAplicacion } from './errores-de-movimientos.js';
import { TrasladoNoEsElUltimo } from './errores-de-traslados.js';
import { mortalidadDelLote } from './mortalidad-de-lote.js';
import type { PropiedadesDeMovimiento, TipoDeMovimiento } from './movimiento-de-lote.js';
import { exigirAnulacionSinPerderRetiro, exigirSalidaSinAplicacionPosterior } from './pasos-y-retiros.js';
import { exigirDesdeElUltimoTraslado, exigirUltimoDelLote } from './traslados-de-lote.js';

let filas = 0;
/** `[tipo, fecha, cabezas]` y lo que cambie. */
const fila = (
  [tipo, fecha, cabezas]: [TipoDeMovimiento, string, number],
  cambios: Partial<PropiedadesDeMovimiento> = {},
) =>
  ({
    id: Identificador.desde(`00000000-0000-4000-8000-${String(++filas).padStart(12, '0')}`),
    tipo,
    fecha,
    cabezas,
    categoria: 'oveja',
    localidadId: 'finca',
    parId: null,
    trasladoId: null,
    ...cambios,
  }) as PropiedadesDeMovimiento;

const trasladoEntero = () => {
  const comun = { parId: 'p', trasladoId: 't' };
  return [
    fila(['alta_inicial', '2026-01-01', 10]),
    fila(['traslado_salida', '2026-02-01', 10], comun),
    fila(['traslado_entrada', '2026-02-01', 10], { ...comun, localidadId: 'otra' }),
  ];
};

describe('un lote que viajó completo', () => {
  it('no admite movimientos anteriores a su traslado', () => {
    expect(() => exigirDesdeElUltimoTraslado(trasladoEntero(), '2026-01-31')).toThrow(AnteriorAUnTraslado);
    expect(() => exigirDesdeElUltimoTraslado(trasladoEntero(), '2026-02-01')).not.toThrow();
  });

  it('solo anula el traslado que es lo último del lote', () => {
    const datos = { trasladoId: 't', fecha: '2026-02-01', destino: 'otra' };
    const despues = [...trasladoEntero(), fila(['muerte', '2026-02-02', 1], { localidadId: 'otra' })];

    expect(() => exigirUltimoDelLote(trasladoEntero(), datos)).not.toThrow();
    expect(() => exigirUltimoDelLote(despues, datos)).toThrow(TrasladoNoEsElUltimo);
  });
});

describe('las aplicaciones y las salidas', () => {
  const libro = [fila(['alta_inicial', '2026-01-01', 10])];
  const tratadas = [{ fecha: '2026-03-01', cabezas: 10 }];

  it('no deja salir antes de la aplicación lo que hacía falta para ella', () => {
    const salida = { fecha: '2026-02-01', cabezas: 1 };

    expect(() => exigirSalidaSinAplicacionPosterior(libro, tratadas, salida)).toThrow(SalidaAntesDeUnaAplicacion);
  });

  it('no anula lo que dejaría al lote con menos cabezas que las tratadas', () => {
    expect(() => exigirAnulacionSinPerderRetiro([], tratadas)).toThrow(AnulacionSinRetiro);
    expect(() => exigirAnulacionSinPerderRetiro(libro, tratadas)).not.toThrow();
  });
});

describe('la mortalidad de un lote', () => {
  it('suma muertes y descartes a las bajas por muerte sobre lo que entró, sin los pasos internos', () => {
    const libro = [
      fila(['alta_inicial', '2026-01-01', 5088]),
      fila(['paso_salida', '2026-01-05', 100], { parId: 'x' }),
      fila(['paso_entrada', '2026-01-05', 100], { parId: 'x' }),
      fila(['muerte', '2026-01-06', 180]),
      fila(['descarte', '2026-01-07', 20]),
    ];

    expect(mortalidadDelLote(libro, 10)).toEqual({ entradas: 5088, muertes: 210, porcentaje: 4.13 });
    expect(mortalidadDelLote([], 0).porcentaje).toBeNull();
  });
});
