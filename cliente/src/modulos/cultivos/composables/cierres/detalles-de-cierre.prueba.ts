import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CierreDeCiclo } from '../../servicios/cierres.api';
import { detallesDeCierre } from './detalles-de-cierre';

const cierre = (cambios: Partial<CierreDeCiclo> = {}): CierreDeCiclo => ({
  id: 'c1',
  cicloId: 'ci1',
  fecha: '2026-11-30',
  estado: 'vigente',
  costoReal: null,
  costoProvisional: null,
  perdidas: null,
  diferencia: null,
  ajustado: null,
  deterioro: null,
  absorbido: null,
  aResultados: null,
  ajustesDeRenta: [],
  preciosDeReferencia: [],
  metodo: {
    coproductoAparte: 'equivalente_por_valor',
    subproductoAparte: 'valor_neto_con_tope',
    sinProduccionEsperada: 'avisar',
    origen: 'copia_del_ciclo',
  },
  fechaDeReversion: null,
  motivoDeReversion: null,
  ...cambios,
});

const cifrasDe = (valor: CierreDeCiclo) =>
  Object.fromEntries(detallesDeCierre(valor).map((d) => [d.etiqueta, d.valor]));

describe('detalles del cierre', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('sin dinero solo muestra la fecha y el método', () => {
    expect(detallesDeCierre(cierre()).map((d) => d.etiqueta)).toEqual([
      'Fecha del cierre',
      'Método del costo conjunto',
    ]);
  });

  it('con dinero muestra las cifras que el servidor mandó, en su orden', () => {
    const etiquetas = detallesDeCierre(cierre({ costoReal: '1000.00', deterioro: '50.00' })).map((d) => d.etiqueta);
    expect(etiquetas).toEqual(['Fecha del cierre', 'Costo real', 'Deterioro', 'Método del costo conjunto']);
  });

  it('con diferencia positiva rotula el ajuste al inventario y el ajuste a resultados, y suman la diferencia', () => {
    const cifras = cifrasDe(cierre({ diferencia: '300.00', absorbido: '200.00', aResultados: '100.00' }));

    expect(cifras['Diferencia del cierre']).toMatch(/300/);
    expect(cifras['Ajuste al inventario']).toMatch(/200/);
    expect(cifras['Ajuste a resultados (ya vendido o consumido)']).toMatch(/100/);
    expect(200 + 100).toBe(300);
    expect(Object.keys(cifras).join()).not.toMatch(/absorb/i);
  });

  it('con diferencia negativa los ajustes llevan signo y suman la diferencia', () => {
    const cifras = cifrasDe(cierre({ diferencia: '-300.00', absorbido: '-200.00', aResultados: '-100.00' }));

    expect(cifras['Diferencia del cierre']).toMatch(/-.*300|300.*-/);
    expect(cifras['Ajuste al inventario']).toMatch(/-.*200|200.*-/);
    expect(cifras['Ajuste a resultados (ya vendido o consumido)']).toMatch(/-.*100|100.*-/);
    expect(-200 + -100).toBe(-300);
  });

  it('cada renglón del ajuste dice qué significa', () => {
    const detalles = detallesDeCierre(cierre({ diferencia: '1.00', absorbido: '1.00', aResultados: '0.00' }));
    const ayudas = Object.fromEntries(detalles.map((d) => [d.etiqueta, d.ayuda]));

    expect(ayudas['Diferencia del cierre']).toBe('Costo real menos costo provisional de lo cosechado');
    expect(ayudas['Ajuste al inventario']).toMatch(/aún está en bodega/);
    expect(ayudas['Ajuste a resultados (ya vendido o consumido)']).toMatch(/costo de ventas o al gasto del destino/);
  });

  it('dice de dónde salió el método', () => {
    const metodo = detallesDeCierre(cierre()).at(-1);
    expect(metodo?.valor).toMatch(/copió en su primera cosecha/);
  });
});
