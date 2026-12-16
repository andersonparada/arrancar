import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { BajaLeida } from '../../dto/baja.dto.js';
import { RegimenFijo } from '../../../pruebas/dobles-de-leche.js';
import { BajasConSoporteReporte } from './bajas-con-soporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

const baja = (id: string, cambios: Partial<BajaLeida>): BajaLeida =>
  ({
    ...{ id, animalId: id, animalArete: id, loteId: null, cabezas: 1, categoria: 'vaca', fecha: '2026-05-10' },
    ...{ tipo: 'muerte', ventaId: null, ventaNumero: null, causa: 'enfermedad', detalleDeCausa: null },
    ...{ pesoKg: null, retiroForzado: false, estado: 'vigente', anuladoEn: null, motivoDeAnulacion: null },
    ...{ observaciones: null, clasesDeDocumento: [] },
    ...cambios,
  }) as BajaLeida;

const reporteCon = (bajas: BajaLeida[], regimenGeneral: boolean) =>
  new BajasConSoporteReporte({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    bajas: { listar: async () => bajas },
    consultas: { alcanceLimitado: async () => false },
    regimen: new RegimenFijo(regimenGeneral),
  } as unknown as DependenciasDeReportes);

const periodo = { desde: '2026-01-01', hasta: '2026-12-31' };

const bajas = [
  baja('sin-papel', {}),
  baja('con-acta', { clasesDeDocumento: ['acta_notarial'] }),
  baja('extraviada', { tipo: 'extravio', causa: null }),
  baja('vendida', { tipo: 'venta', causa: null }),
];

const iva = (resultado: Awaited<ReturnType<BajasConSoporteReporte['ejecutar']>>) =>
  Object.fromEntries(resultado.bajas.map((b) => [b.animalArete, b.posibleIvaPorFaltante]));

describe('Bajas con su soporte: posible IVA por faltante según el régimen', () => {
  it('en el régimen general avisa de la pérdida sin soporte y del extravío, no de la que tiene acta ni de la venta', async () => {
    const resultado = await reporteCon(bajas, true).ejecutar(operadorDePrueba(), periodo);

    expect(iva(resultado)).toEqual({ 'sin-papel': true, 'con-acta': false, extraviada: true, vendida: false });
    expect(resultado.sinSoporteSuficiente).toBe(2);
  });

  it('fuera del régimen general nunca avisa de IVA, aunque falte el soporte', async () => {
    const resultado = await reporteCon(bajas, false).ejecutar(operadorDePrueba(), periodo);

    expect(Object.values(iva(resultado))).toEqual([false, false, false, false]);
    expect(resultado.sinSoporteSuficiente).toBe(2);
  });
});
