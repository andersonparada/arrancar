/**
 * Los avisos con que Inventarios responde al reemplazar la salida de una venta anulada por una salida especial
 * (VCJ-4j): los reales de la regla del IVA y de la causa, ninguno cita la ley.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeAjustes } from '../../../../pruebas/escenario-de-ajustes.js';
import { ARTICULO, BODEGA } from '../../../../pruebas/escenario-del-kardex.js';
import type { DocumentoGuardado } from '../../../puertos/repositorio-de-documentos.js';
import type { DatosDeReclasificacion, DependenciasDeReclasificacion, SalidaPorReemplazar } from './dependencias.js';
import { SalidaEspecialPorVentaAnulada } from './salida-especial-por-venta-anulada.js';

type Causa = 'retiro_del_dueno' | 'donacion' | 'muestra';

const DE_DONACION =
  'Algunas donaciones entre familiares pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.';
const DE_MUESTRA = 'La muestra se entrega gratis, pero se trata como una donación: también requiere factura.';

let e: EscenarioDeAjustes;

beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada();
});

const salida: SalidaPorReemplazar = {
  origenId: 'venta-1',
  documento: { id: 'salida-1', bodegaId: BODEGA } as DocumentoGuardado,
  movimientos: [],
  renglones: [{ articuloId: ARTICULO, loteId: null, porDevolver: 20_000n } as SalidaPorReemplazar['renglones'][number]],
};

async function reemplazar(causa: Causa) {
  const datos = {
    modulo: 'cuentas-por-cobrar',
    fecha: '2026-09-02',
    motivo: 'Error',
    referencia: 'Venta 1',
  } as DatosDeReclasificacion;
  const dependencias = e.dependenciasDeSalidasEspeciales as unknown as DependenciasDeReclasificacion;
  const hecho = { tipo: 'salida_especial' as const, causa, soporte: 'Acta 1', entregadoA: null };
  const { reemplazo } = await new SalidaEspecialPorVentaAnulada(dependencias).registrar(
    e.operador,
    { datos, salida },
    hecho,
  );
  return reemplazo;
}

describe('SalidaEspecialPorVentaAnulada', () => {
  it.each([
    ['retiro_del_dueno', []],
    ['donacion', [DE_DONACION]],
    ['muestra', [DE_MUESTRA]],
  ] as const)('«%s» en régimen general: requiere factura y solo su aviso propio', async (causa, avisos) => {
    const reemplazo = await reemplazar(causa);

    expect(reemplazo.documento.requiereFactura).toBe(true);
    expect(reemplazo.avisos).toEqual(avisos);
    expect(reemplazo.avisos.join(' ')).not.toMatch(/art\.|Ley del|Decreto/);
  });

  it.each(['retiro_del_dueno', 'donacion', 'muestra'] as const)(
    '«%s» sin débito fiscal: ni marca ni aviso propio',
    async (causa) => {
      e.fiscal.regimen = 'pequeno_contribuyente';

      const reemplazo = await reemplazar(causa);

      expect(reemplazo).toMatchObject({ documento: { requiereFactura: false }, avisos: [] });
    },
  );
});
