import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { filaDePrueba } from '../../../pruebas/datos-de-dte.soporte.js';
import {
  armarEscenarioDeVentas,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { ventaLigada } from '../../../pruebas/ventas-anotadas.soporte.js';

let e: EscenarioDeVentas;

const AUTORIZACION = '6f1f3b0e-1c1a-4b57-9d33-0a1b2c3d4e5f';

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

/** Una factura FEL que fue a la cartera; después el módulo se desactiva. */
async function facturaConCarteraYModuloApagado() {
  e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];
  const { documento } = await e.registrar.ejecutar(
    e.operador,
    solicitudDeVenta({ tipoDte: 'FACT', autorizacionFel: AUTORIZACION }),
  );
  e.destinos.activosDeLaCuenta = [];
  return documento;
}

const bandejaConLaAnulacion = (cambios = {}) =>
  e.filasDeLaBandeja.agregar(
    filaDePrueba({ autorizacionFel: AUTORIZACION, estadoSat: 'anulado', anuladoEnLaSatEl: '2026-04-10', ...cambios }),
  );

describe('reflejar la anulación de la SAT', () => {
  it('anula con la fecha de la SAT, avisa que se anula, la deja pendiente en el destino y la audita', async () => {
    const documento = await facturaConCarteraYModuloApagado();
    await bandejaConLaAnulacion();

    const { documento: anulado } = await e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id });

    expect(anulado).toMatchObject({
      estado: 'anulado',
      anulacion: { causa: 'fel_anulada_en_la_sat', fecha: '2026-04-10' },
      anulacionPendienteEnDestinoEn: expect.any(String),
    });
    // El mediador no lo entrega a la cartera apagada; sí a quien ligó el documento.
    expect(e.destinos.avisosDeBaja).toEqual([expect.objectContaining({ aviso: 'anular', documentoId: documento.id })]);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'libro-de-ventas.documentos',
        registroId: documento.id,
        accion: 'anular',
        anterior: expect.objectContaining({ estado: 'vigente' }),
      }),
    ]);
    expect(e.publicadorEventos.nombres()).toContain('libro-de-ventas.documento_anulado');
  });

  it('sin la fila anulada en la bandeja no se refleja nada', async () => {
    const documento = await facturaConCarteraYModuloApagado();

    await expect(e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id })).rejects.toMatchObject({
      codigo: 'anulacion_no_confirmada_por_la_sat',
    });
    await bandejaConLaAnulacion({ estadoSat: 'vigente', anuladoEnLaSatEl: null });
    await expect(e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id })).rejects.toMatchObject({
      codigo: 'anulacion_no_confirmada_por_la_sat',
    });
  });

  it('con el destino activo, o sin destino, se anula normalmente: reflejar no aplica', async () => {
    const documento = await facturaConCarteraYModuloApagado();
    await bandejaConLaAnulacion();
    e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];
    await expect(e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id })).rejects.toMatchObject({
      codigo: 'destino_activo_para_reflejar',
    });

    e.destinos.activosDeLaCuenta = [];
    const sinDestino = await e.registrar.ejecutar(e.operador, solicitudDeVenta());
    await expect(
      e.reflejarAnulacion.ejecutar(e.operador, { documentoId: sinDestino.documento.id }),
    ).rejects.toMatchObject({ codigo: 'destino_activo_para_reflejar' });
  });

  it('un documento que no existe no se encuentra, y uno ya anulado no se vuelve a anular', async () => {
    await expect(
      e.reflejarAnulacion.ejecutar(e.operador, { documentoId: '99999999-9999-4999-8999-999999999999' }),
    ).rejects.toBeInstanceOf(RecursoNoEncontrado);

    const documento = await facturaConCarteraYModuloApagado();
    await bandejaConLaAnulacion();
    await e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id });
    await expect(e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id })).rejects.toMatchObject({
      codigo: 'documento_ya_anulado',
    });
  });

  it('la que cubre ventas anotadas no se refleja: no habría quién suelte la liga', async () => {
    e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];
    const venta = ventaLigada();
    e.ventasAnotadas.preparada = { ventas: [venta], cargoIds: ['cargo'], serviciosSinCobrar: false };
    const { documento } = await e.registrar.ejecutar(
      e.operador,
      solicitudDeVenta({
        ...{ tipoDte: 'FACT', autorizacionFel: AUTORIZACION, ventasAnotadas: [venta.ventaId] },
        motivoDelImpuesto: 'Así se declara',
      }),
    );
    e.destinos.activosDeLaCuenta = [];
    await bandejaConLaAnulacion();

    await expect(e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id })).rejects.toMatchObject({
      codigo: 'liga_no_valida',
    });
    expect(e.auditoria.entradas.map(({ accion }) => accion)).not.toContain('anular');
  });

  it('la anulación de la SAT no puede ser anterior a la emisión ni futura', async () => {
    const documento = await facturaConCarteraYModuloApagado();
    await bandejaConLaAnulacion({ anuladoEnLaSatEl: '2026-03-01' });

    await expect(e.reflejarAnulacion.ejecutar(e.operador, { documentoId: documento.id })).rejects.toMatchObject({
      codigo: 'fecha_de_anulacion_invalida',
    });
  });
});
