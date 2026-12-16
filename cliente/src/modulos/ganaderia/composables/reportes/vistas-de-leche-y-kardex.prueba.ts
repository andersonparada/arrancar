import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BalanceDeLeche, KardexDelAnimal } from '../../servicios/reportes.api';
import { UNIDADES_GUARDADAS, type UnidadesDeReporte } from './unidades-de-reporte';
import { lineasDelKardex, vistaDelKardex } from './vista-de-kardex';
import { vistaDelBalanceDeLeche } from './vista-de-leche';

describe('balance de leche', () => {
  const balance: BalanceDeLeche = {
    resumen: [
      {
        mes: '2026-11',
        localidadId: 'f1',
        localidadNombre: 'La Esperanza',
        especie: 'bovino',
        producida: '1200.00',
        entregada: '1000.00',
        aTerneros: '100.00',
        consumoInterno: '50.00',
        descartada: '30.00',
        merma: '20.00',
        mermaPorcentaje: 1.67,
      },
    ],
    entregasPorComprador: [
      { periodo: '2026-11', compradorId: 'c1', comprador: 'Lácteos del Valle', litros: '1000.00' },
    ],
    controlContraTanque: [
      {
        fecha: '2026-11-03',
        localidadId: 'f1',
        localidadNombre: 'La Esperanza',
        especie: 'bovino',
        litrosControlados: '48.50',
        litrosDelTanque: '50.00',
        diferencia: '1.50',
      },
    ],
  };

  it('muestra el nombre de la finca que manda el servidor y reparte en tres secciones', () => {
    const vista = vistaDelBalanceDeLeche(balance, UNIDADES_GUARDADAS);
    expect(vista.secciones.map((s) => s.titulo)).toEqual([
      'Resumen por mes',
      'Entregas por comprador',
      'Control por vaca contra el tanque',
    ]);
    expect(vista.secciones[0]!.filas[0]!.celdas).toMatchObject({
      finca: 'La Esperanza',
      producida: 1200,
      mermaPorcentaje: 1.67,
    });
    expect(vista.secciones[2]!.filas[0]!.celdas.diferencia).toBe(1.5);
  });

  it('en botellas convierte con el factor y lo dice en los encabezados', () => {
    const botellas: UnidadesDeReporte = { ...UNIDADES_GUARDADAS, leche: { tipo: 'botella', litrosPorUnidad: 0.75 } };
    const [resumen, entregas, control] = vistaDelBalanceDeLeche(balance, botellas).secciones;
    expect(resumen!.filas[0]!.celdas).toMatchObject({ producida: 1600, entregada: 1333.33 });
    expect(resumen!.columnas.map((c) => c.titulo)).toContain('Producida (botellas)');
    expect(entregas!.filas[0]!.celdas.litros).toBe(1333.33);
    expect(control!.filas[0]!.celdas.controlados).toBe(64.67);
    expect(control!.columnas.map((c) => c.titulo)).toContain('Diferencia (botellas)');
  });

  it('en litros deja las cifras guardadas con (L) en los encabezados', () => {
    const [resumen] = vistaDelBalanceDeLeche(balance, UNIDADES_GUARDADAS).secciones;
    expect(resumen!.filas[0]!.celdas.producida).toBe(1200);
    expect(resumen!.columnas.map((c) => c.titulo)).toContain('Producida (L)');
  });

  it('sin ordeños dice que no hay y no muestra las demás tablas vacías', () => {
    const vista = vistaDelBalanceDeLeche(
      { resumen: [], entregasPorComprador: [], controlContraTanque: [] },
      UNIDADES_GUARDADAS,
    );
    expect(vista.secciones).toHaveLength(1);
    expect(vista.secciones[0]!.vacio).toMatch(/No hay ordeños/);
  });
});

describe('kárdex del animal', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const kardex = (cambios: Partial<KardexDelAnimal> = {}): KardexDelAnimal =>
    ({
      ficha: {
        arete: '0123',
        nombre: null,
        categoria: 'vaca',
        localidadNombre: 'La Esperanza',
        fechaDeAlta: '2024-01-10',
        origen: 'inventario_inicial',
        categorias: [
          { id: 'c1', desde: '2024-01-10', hasta: null, categoria: 'vaca', proposito: 'leche', motivo: 'alta' },
        ],
        ubicaciones: [
          {
            id: 'u1',
            desde: '2024-01-10',
            hasta: null,
            localidadId: 'f1',
            localidadNombre: 'La Esperanza',
            parcelaId: null,
            parcelaNombre: 'Potrero Alto',
          },
        ],
        propiedades: [],
        fierros: [],
        cambiosDeIdentificacion: [],
      },
      compra: null,
      pesajes: [{ fecha: '2025-02-01', pesoKg: '430.00' }],
      sanidad: [{ fecha: '2025-01-15', productoNombre: 'Ivermectina', motivo: null, estado: 'vigente' }],
      reproduccion: {
        servicios: [{ fecha: '2025-03-01', tipo: 'inseminacion' }],
        diagnosticos: [{ fecha: '2025-04-15', resultado: 'prenada' }],
        partos: [{ fecha: '2025-12-01', tipo: 'normal', criasVivas: 1, estado: 'vigente' }],
        lactancias: [],
      },
      bajas: [],
      seccionesSinPermiso: [],
      ...cambios,
    }) as unknown as KardexDelAnimal;

  it('junta toda la historia en orden de fecha', () => {
    const clases = lineasDelKardex(kardex(), 'kg').map((l) => l.clase);
    expect(clases).toEqual(['Alta', 'Categoría', 'Ubicación', 'Sanidad', 'Pesaje', 'Servicio', 'Diagnóstico', 'Parto']);
    expect(lineasDelKardex(kardex(), 'kg')[0]!.detalle).toBe('Inventario inicial');
  });

  it('muestra el pesaje en libras o en kilos según la empresa', () => {
    const detalle = (unidad: 'kg' | 'lb') =>
      lineasDelKardex(kardex(), unidad).find((l) => l.clase === 'Pesaje')!.detalle;
    expect(detalle('lb')).toBe('947.99 lb');
    expect(detalle('kg')).toBe('430 kg');
  });

  it('un parto anulado se ve como anulado', () => {
    const datos = kardex();
    datos.reproduccion.partos[0]!.estado = 'anulado';
    const parto = lineasDelKardex(datos, 'kg').find((l) => l.clase === 'Parto')!;
    expect(parto.detalle).toContain('anulado');
  });

  it('dice qué secciones no se muestran por falta de permiso', () => {
    const vista = vistaDelKardex(kardex({ seccionesSinPermiso: ['pesajes', 'compra'] }), 'kg');
    expect(vista.avisos[0]).toBe('No se muestran los pesajes, la compra: le falta el permiso para verlos.');
    expect(vistaDelKardex(kardex(), 'kg').avisos).toEqual([]);
  });
});
