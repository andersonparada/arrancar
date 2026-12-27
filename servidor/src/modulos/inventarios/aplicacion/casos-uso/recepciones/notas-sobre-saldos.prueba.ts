/** Qué rebaja una nota (INV-5e) y sus guardias, con el kardex y el libro en memoria. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AplicacionDeLaNotaObligatoria,
  NotaAplicadaAlSaldoInicial,
  SaldoInicialConDocumentos,
} from '../../../dominio/errores-de-notas.js';
import { EscenarioDeRecepciones } from '../../../pruebas/escenario-de-recepciones.js';
import { EscenarioDeSaldosIniciales } from '../../../pruebas/escenario-de-saldos-iniciales.js';
import { ARTICULO, BODEGA } from '../../../pruebas/escenario-del-kardex.js';
import { EliminarSaldoInicial } from '../saldos-iniciales/eliminar-saldo-inicial.js';
import { RegistrarSaldoInicial } from '../saldos-iniciales/registrar-saldo-inicial.js';

let e: EscenarioDeRecepciones;

beforeEach(() => {
  e = new EscenarioDeRecepciones();
});

/** Recibe la factura `lf`, reparte entre ella la línea de flete `fl` de la misma factura y anota la nota `ln`. */
async function compraConFlete() {
  e.factura('lf', 20_000n);
  e.factura('fl', 5_000n, { documentoId: 'doc-lf' });
  const [documento] = await e.recibir([e.renglon('lf', '100', '200.00')]);
  e.nota('ln', 'lf', 3_000n);
  e.fletes = [
    {
      lineaId: 'fl',
      entradas: [
        {
          ...{ movimientoId: documento!.renglones[0]!.movimientoId, articuloId: documento!.renglones[0]!.articuloId },
          ...{ fecha: '2026-09-01', repartidoCentavos: 5_000n, rebajadoCentavos: 0n },
        },
      ],
    },
  ];
}

describe('qué rebaja la nota', () => {
  it('con mercadería y flete hay que decirlo; diciéndolo, rebaja lo elegido', async () => {
    await compraConFlete();

    await expect(e.rebajar('ln', '10.00')).rejects.toThrow(AplicacionDeLaNotaObligatoria);
    const rebaja = await e.rebajar('ln', '10.00', { sobre: { tipo: 'costo_adicional', lineaId: 'fl' } });

    expect(rebaja.clase).toBe('rebaja_de_costo');
  });

  it('con la factura en el saldo inicial no se deduce: se eligen los renglones', async () => {
    e.factura('lf', 20_000n);
    e.nota('ln', 'lf', 3_000n);
    e.libro.lineasDelLibro.get('ln')!.facturaEnSaldos = true;

    await expect(e.rebajar('ln', '10.00')).rejects.toThrow(AplicacionDeLaNotaObligatoria);
  });
});

describe('guardias del saldo inicial', () => {
  it('una factura «ya en los saldos» no vuelve a la bandeja con una nota aplicada', async () => {
    e.base.cargaInicial.fechaDeInicio = '2026-09-01';
    e.factura('lf', 20_000n, { fechaEmision: '2026-08-20' });
    await e.descartar('lf', 'Ya estaba', 'saldos_iniciales');
    e.notasAplicadasAlSaldo = ['Rebaja de costo 1'];

    await expect(e.devolverALaBandeja('lf')).rejects.toThrow(NotaAplicadaAlSaldoInicial);
  });

  it('un saldo inicial con documentos que lo citan no se elimina', async () => {
    const saldos = new EscenarioDeSaldosIniciales();
    saldos.elegirMetodo('promedio_ponderado');
    const saldo = await new RegistrarSaldoInicial(saldos.dependenciasDeSaldos).ejecutar(saldos.operador, {
      ...{ articuloId: ARTICULO, bodegaId: BODEGA, loteId: null, loteCodigo: null },
      ...{ loteVencimiento: null, cantidad: '10', unidadId: null, costoTotal: '20.00', fechaDeCapa: null },
    });
    saldos.documentosQueCitan = ['Devolución a proveedor 1'];

    const eliminar = new EliminarSaldoInicial(saldos.dependenciasDeSaldos).ejecutar(saldos.operador, saldo.id);

    await expect(eliminar).rejects.toThrow(SaldoInicialConDocumentos);
  });
});
