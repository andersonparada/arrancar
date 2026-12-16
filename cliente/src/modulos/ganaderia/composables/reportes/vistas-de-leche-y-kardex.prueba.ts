import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BalanceDeLeche, KardexDelAnimal } from '../../servicios/reportes.api';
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
    const vista = vistaDelBalanceDeLeche(balance);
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

  it('sin ordeños dice que no hay y no muestra las demás tablas vacías', () => {
    const vista = vistaDelBalanceDeLeche({ resumen: [], entregasPorComprador: [], controlContraTanque: [] });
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
    const clases = lineasDelKardex(kardex()).map((l) => l.clase);
    expect(clases).toEqual(['Alta', 'Categoría', 'Ubicación', 'Sanidad', 'Pesaje', 'Servicio', 'Diagnóstico', 'Parto']);
    expect(lineasDelKardex(kardex())[0]!.detalle).toBe('Inventario inicial');
  });

  it('un parto anulado se ve como anulado', () => {
    const datos = kardex();
    datos.reproduccion.partos[0]!.estado = 'anulado';
    const parto = lineasDelKardex(datos).find((l) => l.clase === 'Parto')!;
    expect(parto.detalle).toContain('anulado');
  });

  it('dice qué secciones no se muestran por falta de permiso', () => {
    const vista = vistaDelKardex(kardex({ seccionesSinPermiso: ['pesajes', 'compra'] }));
    expect(vista.avisos[0]).toBe('No se muestran los pesajes, la compra: le falta el permiso para verlos.');
    expect(vistaDelKardex(kardex()).avisos).toEqual([]);
  });
});
