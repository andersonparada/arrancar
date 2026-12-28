import { describe, expect, it } from 'vitest';
import type { BajasConSoporte, ComprasYVentas } from '../../servicios/reportes.api';
import type { Compra } from '../../servicios/compras.api';
import type { Venta } from '../../servicios/ventas.api';
import { createPinia, setActivePinia } from 'pinia';
import { formatearCeldaDeFila } from './formato-de-celda';
import { UNIDADES_GUARDADAS } from './unidades-de-reporte';
import { vistaDeBajas, vistaDeRetiros } from './vista-de-bajas';
import { vistaDeComprasYVentas, vistaDeGuias } from './vista-de-salidas';

const compra = (cambios: Partial<Compra> = {}): Compra =>
  ({
    numero: 4,
    anioDeNumero: 2026,
    fecha: '2026-03-01',
    proveedor: 'Ganadera del Sur',
    cabezas: 10,
    pesoTotalKg: '3500.00',
    precioTotal: '50000.00',
    moneda: 'GTQ',
    guiaDeMovilizacion: 'G-1',
    lineasDelLibro: 0,
    ...cambios,
  }) as Compra;

const venta = (cambios: Partial<Venta> = {}): Venta =>
  ({
    numero: 2,
    anioDeNumero: 2026,
    fecha: '2026-04-01',
    cliente: 'Coyote Pérez',
    cabezas: 5,
    pesoTotalKg: '2000.00',
    precioTotal: '30000.00',
    moneda: 'GTQ',
    guiaDeMovilizacion: null,
    documentoDeVentaId: null,
    documentoAnulado: false,
    ...cambios,
  }) as Venta;

const comprasYVentas = (cambios: Partial<ComprasYVentas> = {}): ComprasYVentas => ({
  desde: '2026-01-01',
  hasta: '2026-12-15',
  soloFincasAsignadas: false,
  compras: [compra(), compra({ numero: 5, lineasDelLibro: 2 })],
  ventas: [
    venta(),
    venta({ numero: 3, documentoDeVentaId: 'd1' }),
    venta({ numero: 4, documentoDeVentaId: 'd2', documentoAnulado: true }),
  ],
  comprasSinDocumentoFiscal: 1,
  ventasSinDocumentoFiscal: 2,
  ...cambios,
});

describe('compras y ventas de ganado', () => {
  it('marca lo que no tiene documento fiscal y muestra las cifras del servidor', () => {
    const vista = vistaDeComprasYVentas(comprasYVentas(), UNIDADES_GUARDADAS);
    const [compras, ventas] = vista.secciones;
    expect(compras!.filas.map((f) => f.celdas.documento)).toEqual(['Sin documento', 'Sí (2 en el libro)']);
    expect(compras!.filas.map((f) => f.tono)).toEqual(['alerta', undefined]);
    expect(ventas!.filas.map((f) => f.celdas.documento)).toEqual(['Sin documento', 'Sí', 'Documento anulado']);
    expect(vista.cifras.map((c) => c.valor)).toEqual(['1', '2']);
    expect(compras!.filas[0]!.celdas.numero).toBe('4/2026');
  });

  it('muestra los precios con permiso', () => {
    const [compras] = vistaDeComprasYVentas(comprasYVentas(), UNIDADES_GUARDADAS).secciones;
    expect(compras!.columnas.map((c) => c.clave)).toContain('precio');
    expect(compras!.filas[0]!.celdas).toMatchObject({ precio: 50000, moneda: 'GTQ' });
  });

  it('escribe los montos con su moneda, con el formato común', () => {
    setActivePinia(createPinia());
    const [compras] = vistaDeComprasYVentas(comprasYVentas(), UNIDADES_GUARDADAS).secciones;
    const columna = compras!.columnas.find((c) => c.clave === 'precio')!;

    expect(formatearCeldaDeFila(compras!.filas[0]!, columna)).toMatch(/^Q\s?50[,.]000[.,]00$/);
    expect(compras!.columnas.map((c) => c.clave)).not.toContain('moneda');
  });

  it('sin permiso para ver precios el servidor no los manda y no se muestran las columnas', () => {
    const sinPrecios = comprasYVentas({
      compras: [compra({ precioTotal: undefined, moneda: undefined })],
      ventas: [venta({ precioTotal: undefined, moneda: undefined })],
    });
    for (const seccion of vistaDeComprasYVentas(sinPrecios, UNIDADES_GUARDADAS).secciones) {
      expect(seccion.columnas.map((c) => c.clave)).not.toContain('precio');
      expect(seccion.columnas.map((c) => c.clave)).not.toContain('moneda');
    }
  });

  it('muestra el peso total en la unidad de la empresa y la dice en el encabezado', () => {
    const [compras, ventas] = vistaDeComprasYVentas(comprasYVentas(), { ...UNIDADES_GUARDADAS, peso: 'lb' }).secciones;
    expect(compras!.filas[0]!.celdas.peso).toBe(7716.17);
    expect(ventas!.filas[0]!.celdas.peso).toBe(4409.24);
    expect(compras!.columnas.map((c) => c.titulo)).toContain('Peso total (lb)');
    const [enKilos] = vistaDeComprasYVentas(comprasYVentas(), UNIDADES_GUARDADAS).secciones;
    expect(enKilos!.filas[0]!.celdas.peso).toBe(3500);
    expect(enKilos!.columnas.map((c) => c.titulo)).toContain('Peso total (kg)');
  });

  it('con alcance limitado lo dice', () => {
    expect(vistaDeComprasYVentas(comprasYVentas({ soloFincasAsignadas: true }), UNIDADES_GUARDADAS).avisos[0]).toMatch(
      /Solo las fincas asignadas/,
    );
  });
});

describe('guías de movilización', () => {
  it('marca lo que no trae guía y cuenta las faltantes', () => {
    const vista = vistaDeGuias({
      desde: '2026-01-01',
      hasta: '2026-12-15',
      soloFincasAsignadas: true,
      sinGuia: 1,
      filas: [
        {
          origen: 'venta',
          referenciaId: 'v1',
          numero: '2026-1',
          fecha: '2026-02-01',
          cabezas: 3,
          guiaDeMovilizacion: null,
          fechaDeLaGuia: null,
          tieneGuia: false,
        },
        {
          origen: 'traslado',
          referenciaId: 't1',
          numero: '2026-1',
          fecha: '2026-02-02',
          cabezas: 8,
          guiaDeMovilizacion: 'G-9',
          fechaDeLaGuia: '2026-02-02',
          tieneGuia: true,
        },
      ],
    });
    const filas = vista.secciones[0]!.filas;
    expect(filas[0]).toMatchObject({ tono: 'alerta', celdas: { origen: 'Venta', conGuia: false } });
    expect(filas[1]).toMatchObject({ celdas: { origen: 'Traslado entre fincas', conGuia: true } });
    expect(vista.cifras[0]).toMatchObject({ etiqueta: 'Sin guía', valor: '1', destacada: true });
    expect(vista.avisos[0]).toMatch(/Solo las fincas asignadas/);
  });
});

const baja = (cambios = {}) => ({
  id: 'b1',
  animalId: 'a1',
  animalArete: '0123',
  cabezas: 1,
  fecha: '2026-05-01',
  tipo: 'muerte' as const,
  causa: 'enfermedad' as const,
  retiroForzado: false,
  observaciones: null,
  soporte: 'suficiente' as const,
  posibleIvaPorFaltante: false,
  ...cambios,
});

const bajas = (lista: object[]): BajasConSoporte =>
  ({
    desde: '2026-01-01',
    hasta: '2026-12-15',
    soloFincasAsignadas: false,
    bajas: lista,
    sinSoporteSuficiente: 1,
  }) as BajasConSoporte;

describe('bajas con su soporte', () => {
  it('marca la baja sin soporte suficiente y cuenta cuántas son', () => {
    const vista = vistaDeBajas(bajas([baja(), baja({ soporte: 'sin_soporte', tipo: 'robo' })]));
    expect(vista.secciones[0]!.filas.map((f) => f.tono)).toEqual([undefined, 'alerta']);
    expect(vista.secciones[0]!.filas[1]!.celdas).toMatchObject({ tipo: 'Robo', soporte: 'Sin soporte' });
    expect(vista.cifras.find((c) => c.etiqueta === 'Sin soporte suficiente')?.valor).toBe('1');
  });

  it('la columna de IVA por faltante solo sale si alguna baja lo tiene (régimen general)', () => {
    const sin = vistaDeBajas(bajas([baja()]));
    expect(sin.secciones[0]!.columnas.map((c) => c.clave)).not.toContain('iva');
    const con = vistaDeBajas(bajas([baja({ posibleIvaPorFaltante: true, soporte: 'debil' })]));
    expect(con.secciones[0]!.columnas.map((c) => c.clave)).toContain('iva');
    expect(con.avisos.join(' ')).toMatch(/IVA por faltante/);
  });

  it('una baja de un lote se muestra «Por lote»', () => {
    const vista = vistaDeBajas(bajas([baja({ animalId: null, animalArete: null, cabezas: 4 })]));
    expect(vista.secciones[0]!.filas[0]!.celdas).toMatchObject({ animal: 'Por lote', cabezas: 4 });
  });
});

describe('retiros vigentes', () => {
  it('lista los animales con sus fechas y cuenta cuántos están en retiro', () => {
    const vista = vistaDeRetiros({
      fecha: '2026-12-15',
      soloFincasAsignadas: false,
      animales: [
        {
          animalId: 'a1',
          arete: '0123',
          localidadId: 'f1',
          retiroDeLecheHasta: '2026-12-20',
          retiroDeCarneHasta: null,
        },
        { animalId: 'a2', arete: null, localidadId: 'f1', retiroDeLecheHasta: null, retiroDeCarneHasta: '2027-01-02' },
      ],
    });
    expect(vista.cifras[0]!.valor).toBe('2');
    expect(vista.secciones[0]!.filas[1]!.celdas).toMatchObject({ arete: 'Sin arete', carne: '2027-01-02' });
  });

  it('sin animales dice que nadie está en retiro', () => {
    const vista = vistaDeRetiros({ fecha: '2026-12-15', soloFincasAsignadas: false, animales: [] });
    expect(vista.secciones[0]!.vacio).toMatch(/Ningún animal está en retiro/);
  });
});
