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

  it('dice de dónde salió el método', () => {
    const metodo = detallesDeCierre(cierre()).at(-1);
    expect(metodo?.valor).toMatch(/copió en su primera cosecha/);
  });
});
