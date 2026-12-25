import { describe, expect, it } from 'vitest';
import { ReglaDeCompraYaContada, ReglaDeCompraYaContadaAnulada } from './cultivos-compras-ya-contadas.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const datos = {
  empresaId: 'e',
  localidadId: 'loc-1',
  cicloId: 'ciclo-1',
  compraYaContadaId: 'marca-1',
  origenDocumentoId: 'compra-1',
  lineaDeDocumentoId: 'linea-1',
  documento: 'A-7',
  conceptoDeGastoId: 'fletes',
  fechaDelOrigen: '2026-05-10',
  montoCentavos: 89_600,
  baseCentavos: 80_000,
  ivaNoAcreditableCentavos: 9_600,
};

describe('compra ya contada en el saldo inicial (CU-5g)', () => {
  const plan = () => new ReglaDeCompraYaContada().planear(evento('cultivos.compra_ya_contada', datos), CONTEXTO);
  const CONTEXTO = {
    fechaDeInicio: '2026-01-01',
    inicioDeLaEmpresa: '2026-06-01',
    aperturaArmadaEn: null,
    ejerciciosCerrados: new Set<number>(),
    comisionesConFactura: 'por_libro_de_compras' as const,
    ajusteDeLoSalido: 'segun_destino' as const,
  };

  it('saca el costo del gasto contra la transitoria, con la fecha en que la compra entró al gasto', () => {
    expect(descuadre(plan())).toBe(0);
    expect(lineasDe(plan())).toMatchObject([
      { rol: 'apertura_por_regularizar', debe: 89_600 },
      { rol: 'gasto_por_concepto', llave: 'fletes', haber: 80_000 },
      { rol: 'iva_no_acreditable', haber: 9_600 },
    ]);
    expect(plan()).toMatchObject({ partida: { fechaDelHecho: '2026-06-01' } });
  });

  it('de un ejercicio anterior va a otros ingresos y, recogida por la apertura, se compensa', () => {
    expect(plan()).toMatchObject({
      partida: {
        soloSiCambiaDeCuenta: true,
        segunElOrigen: {
          origen: { documentoId: 'compra-1' },
          ejercicioAnterior: [{ rol: 'otros_ingresos', haber: 89_600 }],
          recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', haber: 89_600 }],
        },
      },
    });
  });

  it('deshacerla reversa la partida de la marca con la fecha de la anulación', () => {
    const anulada = evento('cultivos.compra_ya_contada_anulada', { ...datos, fecha: '2026-07-02' });

    expect(new ReglaDeCompraYaContadaAnulada().planear(anulada)).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-07-02',
        origen: { modulo: 'cultivos.compras-ya-contadas', documentoId: 'marca-1' },
      },
    });
  });
});
