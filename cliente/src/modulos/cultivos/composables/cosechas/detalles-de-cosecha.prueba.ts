import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Cosecha, RenglonDeCosecha } from '../../servicios/cosechas.api';
import {
  fraseDeParcela,
  medicionDeUnProducto,
  numeroDeCosecha,
  productosEnUnaLinea,
  resumenDeAnulacionDeCosecha,
  resumenDeCosecha,
} from './detalles-de-cosecha';

const renglon = (cambios: Partial<RenglonDeCosecha> = {}): RenglonDeCosecha => ({
  id: 'r1',
  articuloId: 'a1',
  articuloCodigo: 'MAIZ',
  articuloNombre: 'Maíz',
  papel: 'principal',
  precioDeReferencia: null,
  cuentaEnProduccion: true,
  cantidad: '25.0000',
  calidad: null,
  costoUnitarioProvisional: null,
  costo: null,
  metodoDeMedicion: 'bascula',
  volumenM3: null,
  densidadTM3: null,
  mermaNormalPct: null,
  cantidadBruta: null,
  humedadPct: null,
  boletaDeBascula: null,
  ...cambios,
});

const cosecha = (cambios: Partial<Cosecha> = {}): Cosecha => ({
  id: 'c1',
  anio: 2026,
  numero: 3,
  cicloId: 'ci1',
  cicloCodigo: 'MAIZ-26',
  localidadId: 'l1',
  fecha: '2026-12-10',
  bodegaId: 'b1',
  bodegaNombre: 'Silo',
  parcela: null,
  sinParcelaAnotada: false,
  costoTotal: null,
  valuacion: 'costo',
  avisoDeCarencia: false,
  recibidaTrasCierre: false,
  observaciones: null,
  estado: 'vigente',
  motivoDeAnulacion: null,
  renglones: [renglon(), renglon({ id: 'r2', articuloNombre: 'Frijol', cantidad: '2.0000', calidad: 'Primera' })],
  avisos: [],
  ...cambios,
});

describe('detalles de la cosecha', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('numera con el año y el número', () => {
    expect(numeroDeCosecha(cosecha())).toBe('2026-3');
  });

  it('pone la calidad entre paréntesis', () => {
    expect(productosEnUnaLinea(cosecha().renglones)).toContain('Frijol (Primera)');
  });

  it('el resumen muestra el costo solo si el servidor lo mandó', () => {
    expect(resumenDeCosecha(cosecha(), 'opcional').map(({ etiqueta }) => etiqueta)).not.toContain('Costo');
    expect(resumenDeCosecha(cosecha({ costoTotal: '150.00' }), 'opcional').map(({ etiqueta }) => etiqueta)).toContain(
      'Costo',
    );
  });

  it('dice la merma cuando hubo lo medido antes de ella', () => {
    expect(medicionDeUnProducto(renglon({ cantidadBruta: '100.0000', mermaNormalPct: '2.00' }))).toMatch(
      /merma normal 2\.00 %/,
    );
    expect(medicionDeUnProducto(renglon())).toBe('Báscula');
  });

  it('antes de anular explica qué pasa con la bodega y el costo', () => {
    const texto = resumenDeAnulacionDeCosecha(cosecha({ costoTotal: '150.00' }), 'opcional');
    expect(texto).toMatch(/sale de ella/);
    expect(texto).toMatch(/recupera el costo/);
    expect(resumenDeAnulacionDeCosecha(cosecha(), 'opcional')).not.toMatch(/recupera el costo/);
  });

  it('marca la cosecha recibida tras el cierre y solo esa', () => {
    const marcas = (c: Cosecha) =>
      resumenDeCosecha(c, 'opcional').filter((d) => d.etiqueta === 'Recibida tras el cierre');
    expect(marcas(cosecha({ recibidaTrasCierre: true }))).toHaveLength(1);
    expect(marcas(cosecha())).toHaveLength(0);
  });
});

describe('la parcela de una cosecha guardada', () => {
  const vega = { codigo: 'A', nombre: 'La Vega' };
  const parcelaDe = (datos: Cosecha, pedir: 'opcional' | 'obligatoria' | 'no_pedir') =>
    resumenDeCosecha(datos, pedir).find(({ etiqueta }) => etiqueta === 'Parcela')?.valor;

  it('se muestra con su código y su nombre en la tarjeta, al guardar y al anular', () => {
    const anotada = cosecha({ parcela: vega });

    expect(parcelaDe(anotada, 'opcional')).toBe('A · La Vega');
    expect(parcelaDe(anotada, 'no_pedir')).toBe('A · La Vega');
    expect(fraseDeParcela(anotada, 'opcional')).toBe('Parcela: A · La Vega. ');
    expect(resumenDeAnulacionDeCosecha(anotada, 'opcional')).toMatch(/^Parcela: A · La Vega\. La cosecha 2026-3/);
  });

  it('con varias en el ciclo y ninguna anotada lo dice, salvo que la empresa no la pida', () => {
    const sin = cosecha({ sinParcelaAnotada: true });

    expect(parcelaDe(sin, 'opcional')).toBe('Sin parcela anotada');
    expect(fraseDeParcela(sin, 'obligatoria')).toBe('Sin parcela anotada. ');
    expect(parcelaDe(sin, 'no_pedir')).toBeUndefined();
    expect(fraseDeParcela(sin, 'no_pedir')).toBe('');
  });

  it('un ciclo sin parcelas no dice nada', () => {
    expect(parcelaDe(cosecha(), 'opcional')).toBeUndefined();
  });
});
