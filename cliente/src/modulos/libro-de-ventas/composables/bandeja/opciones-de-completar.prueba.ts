import { describe, expect, it } from 'vitest';
import { documentoEnLista } from '../documentos/documentos.soporte';
import { busquedaDeFacturasVacia } from '../documentos/busqueda-de-facturas';
import {
  ayudaDeLasFacturas,
  DEJAR_COMO_ESTA,
  opcionesDeClientes,
  opcionesDeConceptos,
  opcionesDeFacturas,
  opcionesDeTipoDeDte,
} from './opciones-de-completar';

const formato = { fecha: (f: string) => f, monto: (m: string) => `Q${m}` };

describe('opciones de «Completar»', () => {
  it('los clientes activos van por nombre y después de «Dejar como está»', () => {
    const opciones = opcionesDeClientes([
      { id: '2', nombre: 'Zeta', nit: null, activo: true },
      { id: '1', nombre: 'Álvaro', nit: null, activo: true },
      { id: '3', nombre: 'Inactivo', nit: null, activo: false },
    ]);
    expect(opciones.map(({ texto }) => texto)).toEqual([DEJAR_COMO_ESTA, 'Álvaro', 'Zeta']);
    expect(opciones[0]?.valor).toBeNull();
  });

  it('los conceptos inactivos no se ofrecen', () => {
    const conceptos = [
      { id: 'k1', nombre: 'Leche', activo: true },
      { id: 'k2', nombre: 'Viejo', activo: false },
    ] as unknown as Parameters<typeof opcionesDeConceptos>[0];
    expect(opcionesDeConceptos(conceptos).map(({ valor }) => valor)).toEqual([null, 'k1']);
  });

  it('las facturas van de la más reciente a la más antigua y sin notas ni anuladas', () => {
    const opciones = opcionesDeFacturas(
      [
        documentoEnLista({ id: 'a', fechaEmision: '2026-10-01', numero: '1' }),
        documentoEnLista({ id: 'b', fechaEmision: '2026-10-20', numero: '2' }),
        documentoEnLista({ id: 'n', tipo: 'nota_de_credito' }),
        documentoEnLista({ id: 'x', estado: 'anulado' }),
      ],
      formato,
    );
    expect(opciones.map(({ valor }) => valor)).toEqual([null, 'b', 'a']);
    expect(opciones[1]?.texto).toBe('Factura A-2 · 2026-10-20 · Q1120.00');
  });

  it('los tipos de DTE llevan «Todos» primero y el nombre de la familia', () => {
    const tipos = opcionesDeTipoDeDte();
    expect(tipos[0]).toEqual({ valor: '', texto: 'Todos los tipos' });
    expect(tipos).toContainEqual({ valor: 'NCRE', texto: 'NCRE · Nota de crédito' });
  });
});

describe('ayuda de las facturas de la nota', () => {
  const cliente = { clienteId: 'c1', texto: '' };

  it('distingue una lectura fallida de que no haya facturas', () => {
    const fallo = ayudaDeLasFacturas({ ...busquedaDeFacturasVacia(), fallo: true }, cliente);
    const vacia = ayudaDeLasFacturas(busquedaDeFacturasVacia(), cliente);
    expect(fallo).not.toBe(vacia);
    expect(fallo).toMatch(/No se pudieron leer/);
  });

  it('avisa mientras busca y cuando hay más de las que se muestran', () => {
    expect(ayudaDeLasFacturas({ ...busquedaDeFacturasVacia(), cargando: true }, cliente)).toMatch(/Buscando/);
    const una = [documentoEnLista()];
    expect(ayudaDeLasFacturas({ ...busquedaDeFacturasVacia(), elementos: una, hayMas: true }, cliente)).not.toBe('');
    expect(ayudaDeLasFacturas({ ...busquedaDeFacturasVacia(), elementos: una }, cliente)).toBe('');
  });
});
