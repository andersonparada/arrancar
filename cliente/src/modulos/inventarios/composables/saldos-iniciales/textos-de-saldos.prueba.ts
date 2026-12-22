import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { pantallaDePrueba, saldoDePrueba } from './saldos-de-prueba.soporte';
import {
  descripcionDeSaldo,
  detallesDeSaldo,
  estadoDeLaCarga,
  mensajeDeEliminar,
  resumenDeLaCarga,
  ayudasDeLaCarga,
} from './textos-de-saldos';

beforeEach(() => setActivePinia(createPinia()));

describe('estado de la carga', () => {
  it('sin fecha de inicio no se puede cargar nada', () => {
    expect(estadoDeLaCarga(pantallaDePrueba({ fechaDeInicio: null, fechaDelSaldo: null }))).toBe('sin_fecha');
  });

  it('cerrada gana sobre el método sin elegir', () => {
    const cerrada = pantallaDePrueba({ cargaCerrada: true, metodo: { elegido: false, metodo: 'peps' } });
    expect(estadoDeLaCarga(cerrada)).toBe('cerrada');
  });

  it('abierta con el método sin elegir pide elegirlo', () => {
    expect(estadoDeLaCarga(pantallaDePrueba({ metodo: { elegido: false, metodo: 'peps' } }))).toBe('sin_metodo');
    expect(estadoDeLaCarga(pantallaDePrueba())).toBe('abierta');
  });
});

describe('textos de un renglón', () => {
  it('sin costos no muestra líneas de dinero', () => {
    const detalles = detallesDeSaldo(saldoDePrueba({ costoTotal: null, costoUnitario: null }), false);
    expect(detalles.map((detalle) => detalle.etiqueta)).toEqual(['Cantidad']);
  });

  it('con otra unidad muestra la cantidad en la base; con PEPS, la fecha de la capa', () => {
    const saldo = saldoDePrueba({ unidadNombre: 'Quintal', cantidadBase: '100.0000', loteCodigo: 'L-1' });
    const etiquetas = detallesDeSaldo(saldo, true).map((detalle) => detalle.etiqueta);
    expect(etiquetas).toContain('En unidad base');
    expect(etiquetas).toContain('Lote');
    expect(etiquetas).toContain('Fecha de la capa');
    expect(detallesDeSaldo(saldo, false).map((detalle) => detalle.etiqueta)).not.toContain('Fecha de la capa');
  });

  it('la confirmación de eliminar dice qué se quita y qué pasa con el costo', () => {
    const saldo = saldoDePrueba({ loteCodigo: 'L-1' });
    expect(descripcionDeSaldo(saldo)).toMatch(/Maíz, lote L-1 en Bodega central/);
    expect(mensajeDeEliminar(saldo)).toMatch(/se vuelve a calcular/);
  });

  it('el resumen usa singular y plural y calla el valor sin permiso', () => {
    const una = pantallaDePrueba({ totales: { renglones: 1, articulos: 1, valor: null } });
    expect(resumenDeLaCarga(una)).toBe('1 renglón de 1 artículo');
    const varias = pantallaDePrueba({ totales: { renglones: 3, articulos: 2, valor: '10.00' } });
    expect(resumenDeLaCarga(varias)).toMatch(/^3 renglones de 2 artículos por /);
  });
});

describe('ayudas de la carga', () => {
  it('salen solo las de los módulos activos', () => {
    expect(ayudasDeLaCarga(() => false)).toEqual([]);
    expect(ayudasDeLaCarga((clave) => clave === 'contabilidad')).toEqual([
      'Si esta mercadería la aportó el dueño, regístrela como aporte.',
    ]);
    expect(ayudasDeLaCarga(() => true)).toHaveLength(2);
  });
});
