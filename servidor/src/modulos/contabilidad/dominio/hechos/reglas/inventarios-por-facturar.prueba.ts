import { describe, expect, it } from 'vitest';
import { catalogoDeReglasDeContabilizacion } from '../reglas-de-contabilizacion.js';
import type { ContextoDeReglas, PlanDeHecho } from '../plan-de-hecho.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: '2026-01-01',
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const renglon = (costoCentavos: number, residuoCentavos?: number) => ({
  movimientoId: 'm',
  articuloId: 'a',
  tipoDeInventario: 'mercaderia',
  cantidad: '1.0000',
  costoCentavos,
  residuoCentavos,
});

const comunes = { empresaId: 'e', documentoId: 'd', clase: 'x', numero: 3, fecha: '2026-03-01', bodegaId: 'b' };

function planDe(nombre: string, datos: object): PlanDeHecho {
  const hecho = evento(`inventarios.${nombre}`, datos);
  return catalogoDeReglasDeContabilizacion().de(hecho.nombre)!.planear(hecho, contexto);
}

const resumen = (plan: PlanDeHecho) => lineasDe(plan).map((l) => [l.rol, l.debe - l.haber, l.proveedorId ?? null]);

const liga = {
  ...{ empresaId: 'e', documentoId: 'liga', fecha: '2026-03-02', documentoDeCompraId: 'f', proveedorId: 'p' },
  renglones: [
    { costoRecibidoCentavos: 600, costoFacturadoCentavos: 700 },
    { costoRecibidoCentavos: 400, costoFacturadoCentavos: 400 },
  ],
};

const baja = {
  ...{ empresaId: 'e', documentoId: 'baja', fecha: '2026-03-03', proveedorId: 'p', montoCentavos: 500 },
  ...{ enBodegaCentavos: 0, yaSalidoCentavos: 0, ajuste: null },
};

describe('las partidas de «Me llegó»', () => {
  it('anotar carga el inventario y deja la deuda por facturar a su proveedor, sin IVA', () => {
    const plan = planDe('entrada_por_facturar_registrada', {
      ...comunes,
      proveedorId: 'p',
      renglones: [renglon(1_000_000)],
    });

    expect(resumen(plan)).toEqual([
      ['inventario', 1_000_000, null],
      ['mercaderia_recibida_por_facturar', -1_000_000, 'p'],
    ]);
  });

  it('devolver baja la deuda por lo de la entrada y la diferencia va a costo de ventas', () => {
    const plan = planDe('devolucion_por_facturar', {
      ...comunes,
      proveedorId: 'p',
      renglones: [renglon(1_250, -10)],
    });

    expect(resumen(plan)).toEqual([
      ['mercaderia_recibida_por_facturar', 1_250, 'p'],
      ['costo_de_ventas', -10, null],
      ['inventario', -1_240, null],
    ]);
  });

  it('ligar pasa al puente solo lo recibido: la diferencia de precio llega en costo_ajustado', () => {
    const plan = planDe('entrada_facturada', liga);

    expect(resumen(plan)).toEqual([
      ['mercaderia_recibida_por_facturar', 1_000, 'p'],
      ['puente_compras_de_inventario', -1_000, null],
    ]);
  });

  it('desligar cancela la partida de la liga, sin veto', () => {
    expect(planDe('entrada_desligada', liga)).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        origen: { modulo: 'inventarios.facturas-de-entradas', documentoId: 'liga' },
        cancelacion: { forma: 'cancelar', sinVeto: true },
      },
    });
  });

  it('un regalo o una deuda perdonada son otros ingresos, y deshacerlos los cancela', () => {
    const datos = { ...baja, claseDeBaja: 'deuda_perdonada' };

    expect(resumen(planDe('baja_por_facturar', datos))).toEqual([
      ['mercaderia_recibida_por_facturar', 500, 'p'],
      ['otros_ingresos', -500, null],
    ]);
    expect(planDe('baja_por_facturar_deshecha', datos)).toMatchObject({ tipo: 'cancelacion' });
  });

  it('la bonificación baja la bodega y lo sin salida; deshacerla la quita la anulación de su rebaja', () => {
    const reparto = {
      tipoDeInventario: 'mercaderia',
      absorbidoCentavos: -300,
      aResultadosCentavos: -200,
      sinSalidaCentavos: -200,
    };
    const ajuste = {
      documentoId: 'rebaja',
      documentoDeCompraId: null,
      renglones: [renglon(-500)],
      repartos: [reparto],
    };
    const plan = planDe('baja_por_facturar', { ...baja, claseDeBaja: 'bonificacion', ajuste });

    expect(descuadre(plan)).toBe(0);
    expect(resumen(plan).map(([rol, monto]) => [rol, monto])).toEqual([
      ['mercaderia_recibida_por_facturar', 500],
      ['inventario', -300],
      ['costo_de_ventas', -200],
    ]);
    expect(plan).toMatchObject({ partida: { origen: { documentoId: 'rebaja' } } });
    expect(planDe('baja_por_facturar_deshecha', { ...baja, claseDeBaja: 'bonificacion' })).toMatchObject({
      tipo: 'sin_partida',
    });
  });
});
