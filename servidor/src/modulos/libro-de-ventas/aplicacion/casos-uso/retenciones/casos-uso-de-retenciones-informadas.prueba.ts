import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-baja.js';
import {
  DocumentoNoAdmiteRetenciones,
  DocumentoSinCliente,
  MotivoDelAjusteObligatorio,
  PeriodoDeAplicacionInvalido,
  RetencionAnulada,
  RetencionAplicada,
  RetencionConConstancia,
  RetencionInvalida,
  RetencionRepetida,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import { AVISO_ENTRE_AGENTES } from '../../../dominio/retenciones/avisos-de-retenciones.js';
import {
  facturaConRetencion,
  LINEA_GRANDE,
  notaDeCredito,
  unicaRetencionDe,
} from '../../../pruebas/ayudas-de-retenciones.soporte.js';
import { CarteraRechaza } from '../../../pruebas/vecinos-de-ventas-en-memoria.soporte.js';
import {
  armarEscenarioDeVentas,
  CLIENTE,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { PeriodoDeclarado } from '../../errores.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

const informada = (documentoId: string, cambios = {}) => ({
  documentoId,
  regla: 'iva_sector_publico' as const,
  base: '1200.00',
  monto: '300.00',
  ...cambios,
});

describe('informar una retención', () => {
  it('queda informada sobre el documento, con el período del mes de la factura', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;

    const { resultado, avisos } = await e.informar.ejecutar(e.operador, informada(factura.id, { porcentaje: '25' }));

    expect(resultado).toMatchObject({
      origen: 'informada',
      regla: 'iva_sector_publico',
      base: '1200.00',
      monto: '300.00',
      porcentaje: '25.00',
      periodoDeAplicacion: '2026-03-01',
      esIndebida: false,
      estadoVisible: 'informada',
    });
    expect(avisos).toEqual([]);
    expect(unicaRetencionDe(e, factura.id).montoPropuesto).toBe(30_000);
  });

  it('el ISR a una empresa sobre utilidades se guarda como indebida con su aviso', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;

    const { resultado, avisos } = await e.informar.ejecutar(
      e.operador,
      informada(factura.id, { regla: 'isr_opcional_simplificado' }),
    );

    expect(resultado.esIndebida).toBe(true);
    expect(avisos).toEqual([expect.stringContaining('Retención indebida')]);
  });

  it('una empresa agente de IVA que informa la del sector público lleva el aviso, no la marca', async () => {
    e.historial.regimen = { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: true };
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;

    const { resultado, avisos } = await e.informar.ejecutar(e.operador, informada(factura.id));

    expect(resultado.esIndebida).toBe(false);
    expect(avisos).toEqual([AVISO_ENTRE_AGENTES]);
  });

  it('rechaza lo repetido, las reglas que calcula el sistema, los montos fuera de rango y los documentos que no sirven', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;
    const sinCliente = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ clienteId: null }))).documento;
    const anulado = (await e.registrar.ejecutar(e.operador, solicitudDeVenta())).documento;
    await e.anular.ejecutar(e.operador, { documentoId: anulado.id, causa: 'error_de_captura', motivo: 'x' });
    await e.informar.ejecutar(e.operador, informada(factura.id));

    await expect(e.informar.ejecutar(e.operador, informada(factura.id))).rejects.toThrow(RetencionRepetida);
    await expect(
      e.informar.ejecutar(e.operador, informada(factura.id, { regla: 'iva_factura_especial' })),
    ).rejects.toThrow(RetencionInvalida);
    await expect(
      e.informar.ejecutar(e.operador, informada(factura.id, { monto: '1200.01', regla: 'iva_otro_agente' })),
    ).rejects.toThrow(RetencionInvalida);
    await expect(
      e.informar.ejecutar(e.operador, informada(factura.id, { base: '0', regla: 'iva_otro_agente' })),
    ).rejects.toThrow(RetencionInvalida);
    await expect(
      e.informar.ejecutar(e.operador, informada(sinCliente.id, { regla: 'iva_otro_agente' })),
    ).rejects.toThrow(DocumentoSinCliente);
    await expect(e.informar.ejecutar(e.operador, informada(anulado.id, { regla: 'iva_otro_agente' }))).rejects.toThrow(
      DocumentoYaAnulado,
    );
    await expect(e.informar.ejecutar(e.operador, informada(crypto.randomUUID()))).rejects.toThrow(RecursoNoEncontrado);
  });

  it('solo se informa sobre facturas y notas de débito, no sobre notas de crédito, de abono ni facturas especiales', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;
    const nota = (await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00'))).documento;
    const debito = (
      await e.registrar.ejecutar(
        e.operador,
        solicitudDeVenta({
          tipo: 'nota_de_debito',
          documentoAfectadoId: factura.id,
          serie: 'D',
          lineas: [LINEA_GRANDE],
        }),
      )
    ).documento;

    await expect(e.informar.ejecutar(e.operador, informada(nota.id))).rejects.toThrow(DocumentoNoAdmiteRetenciones);
    const { resultado } = await e.informar.ejecutar(e.operador, informada(debito.id));
    expect(resultado.documentoId).toBe(debito.id);
  });

  it('con el control de períodos encendido no se informa sobre un mes declarado', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    await expect(e.informar.ejecutar(e.operador, informada(factura.id))).rejects.toThrow(PeriodoDeclarado);
  });

  it('un saldo inicial no lleva documento: pide cliente, referencia y fecha, y nace con origen saldo_inicial', async () => {
    const datos = { regla: 'iva_otro_agente' as const, base: '1200.00', monto: '180.00' };

    await expect(e.informar.ejecutar(e.operador, { ...datos, clienteId: CLIENTE })).rejects.toThrow(RetencionInvalida);
    const { resultado } = await e.informar.ejecutar(e.operador, {
      ...datos,
      clienteId: CLIENTE,
      referenciaDeSaldoInicial: ' A-100 ',
      fecha: '2026-01-31',
    });

    expect(resultado).toMatchObject({
      documentoId: null,
      origen: 'saldo_inicial',
      referenciaDeSaldoInicial: 'A-100',
      periodoDeAplicacion: '2026-01-01',
    });
  });
});

describe('ajustar y anular', () => {
  it('ajustar cambia el monto con su motivo, audita `ajustar` y toma el monto nuevo como el de partida de las notas', async () => {
    const factura = await facturaConRetencion(e);
    const retencion = unicaRetencionDe(e, factura.id);

    const { resultado } = await e.ajustarRetencion.ejecutar(e.operador, {
      retencionId: retencion.id,
      monto: '100.00',
      motivo: 'El cliente retuvo menos',
    });

    expect(resultado).toMatchObject({
      monto: '100.00',
      montoPropuesto: '180.00',
      motivoDelAjuste: 'El cliente retuvo menos',
    });
    expect(unicaRetencionDe(e, factura.id).montoAntesDeNotas).toBe(10_000);
    expect(e.auditoria.acciones()).toEqual(['libro-de-ventas.retenciones:ajustar']);
  });

  it('el ajuste exige motivo, un monto entre cero y la base y una retención sin constancia ni descuento', async () => {
    const factura = await facturaConRetencion(e);
    const { id } = unicaRetencionDe(e, factura.id);
    const ajustar = (cambios = {}) =>
      e.ajustarRetencion.ejecutar(e.operador, { retencionId: id, monto: '10.00', motivo: 'x', ...cambios });

    await expect(ajustar({ motivo: '  ' })).rejects.toThrow(MotivoDelAjusteObligatorio);
    await expect(ajustar({ monto: '1200.01' })).rejects.toThrow(RetencionInvalida);
    e.retenciones.guardadas.get(id)!.descontadaEn = '2026-04-02';
    await expect(ajustar()).rejects.toThrow(RetencionAplicada);
    e.retenciones.guardadas.get(id)!.constanciaId = 'constancia';
    await expect(ajustar()).rejects.toThrow(RetencionConConstancia);
    e.retenciones.guardadas.get(id)!.estado = 'anulada';
    await expect(ajustar()).rejects.toThrow(RetencionAnulada);
  });

  it('anular avisa a la cartera, la deja anulada y audita `anular`', async () => {
    e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];
    const factura = await facturaConRetencion(e, { destino: 'cuentas-por-cobrar' });
    const { id } = unicaRetencionDe(e, factura.id);

    const { resultado } = await e.anularRetencion.ejecutar(e.operador, { retencionId: id, motivo: 'Error' });

    expect(resultado.estado).toBe('anulada');
    expect(unicaRetencionDe(e, factura.id).estado).toBe('anulada');
    expect(e.destinos.avisosDeRetencion).toEqual([{ retencionId: id, motivo: 'Error' }]);
    expect(e.auditoria.acciones()).toEqual(['libro-de-ventas.retenciones:anular']);
  });

  it('si la cartera rechaza el aviso, la retención no se anula; con constancia o descontada tampoco', async () => {
    e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];
    const factura = await facturaConRetencion(e, { destino: 'cuentas-por-cobrar' });
    const { id } = unicaRetencionDe(e, factura.id);
    const anular = () => e.anularRetencion.ejecutar(e.operador, { retencionId: id, motivo: 'Error' });

    e.destinos.rechazar = true;
    await expect(anular()).rejects.toThrow(CarteraRechaza);
    e.destinos.rechazar = false;
    e.retenciones.guardadas.get(id)!.descontadaEn = '2026-04-02';
    await expect(anular()).rejects.toThrow(RetencionAplicada);
    e.retenciones.guardadas.get(id)!.constanciaId = 'constancia';
    await expect(anular()).rejects.toThrow(RetencionConConstancia);
  });

  it('cambiar el período exige un mes sin declarar de origen y de destino, y audita `corregir`', async () => {
    const factura = await facturaConRetencion(e);
    const { id } = unicaRetencionDe(e, factura.id);
    const cambiar = (periodo: string) =>
      e.cambiarPeriodo.ejecutar(e.operador, { retencionId: id, periodo, motivo: 'Mes correcto' });
    e.control.bloquea = true;
    e.control.declarados.add('2026-05-01');

    await expect(cambiar('2026-05-10')).rejects.toThrow(PeriodoDeclarado);
    await expect(cambiar('mayo')).rejects.toThrow(PeriodoDeAplicacionInvalido);
    const { resultado } = await cambiar('2026-06-18');

    expect(resultado.periodoDeAplicacion).toBe('2026-06-01');
    expect(unicaRetencionDe(e, factura.id).periodoDeAplicacion).toBe('2026-06-01');
    expect(e.auditoria.acciones()).toEqual(['libro-de-ventas.retenciones:corregir']);
  });
});

describe('órdenes de la cartera', () => {
  it('registrar_retencion_recibida informa sobre el documento y devuelve el id y los avisos', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;

    const respuesta = await e.informarPorOrden.ejecutar(e.operador, {
      documentoId: factura.id,
      clienteId: CLIENTE,
      regla: 'isr_opcional_simplificado',
      baseCentavos: 120_000,
      montoCentavos: 6_000,
    });

    expect(respuesta.retencionId).toBe(unicaRetencionDe(e, factura.id).id);
    expect(respuesta.avisos).toEqual([expect.stringContaining('indebida')]);
  });

  it('marcar_retencion_descontada pone y quita el descuento; una ya descontada o anulada se rechaza', async () => {
    const factura = await facturaConRetencion(e);
    const { id } = unicaRetencionDe(e, factura.id);
    const marcar = (cobroId: string | null, fecha: string | null) =>
      e.marcarDescontada.ejecutar(e.operador, { retencionId: id, cobroId, fecha });

    await marcar('cobro-1', '2026-04-02');
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ descontadaEn: '2026-04-02', cobroId: 'cobro-1' });
    await expect(marcar('cobro-2', '2026-04-03')).rejects.toThrow(RetencionAplicada);
    await expect(marcar('cobro-2', null)).rejects.toThrow(RetencionInvalida);
    await marcar(null, null);
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ descontadaEn: null, cobroId: null });
    e.retenciones.guardadas.get(id)!.estado = 'anulada';
    await expect(marcar('cobro-3', '2026-04-04')).rejects.toThrow(RetencionAnulada);
  });

  it('retenciones_del_cliente trae las vigentes sin descontar, con constancia o sin ella, y sin las de otros documentos', async () => {
    const uno = await facturaConRetencion(e);
    const dos = await facturaConRetencion(e, { numero: '90' });
    const tres = await facturaConRetencion(e, { numero: '91' });
    e.retenciones.guardadas.get(unicaRetencionDe(e, uno.id).id)!.constanciaId = 'constancia';
    await e.retenciones.marcarDescontada(unicaRetencionDe(e, tres.id).id, { cobroId: 'cobro', fecha: '2026-04-02' });

    const todas = await e.retencionesDelCliente.ejecutar(e.operador, { clienteId: CLIENTE, documentoIds: [] });
    const deUna = await e.retencionesDelCliente.ejecutar(e.operador, { clienteId: CLIENTE, documentoIds: [dos.id] });

    expect(todas.map((r) => r.documentoId).sort()).toEqual([uno.id, dos.id].sort());
    expect(todas.find((r) => r.documentoId === uno.id)).toMatchObject({
      constanciaId: 'constancia',
      montoCentavos: 18_000,
    });
    expect(deUna.map((r) => r.documentoId)).toEqual([dos.id]);
  });
});
