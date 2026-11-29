import { beforeEach, describe, expect, it } from 'vitest';
import { MOTIVO_DE_LAS_NOTAS_VIGENTES } from '../../../dominio/retenciones/ajuste-por-nota-de-credito.js';
import {
  FacturaEspecialSinCliente,
  RetencionConConstancia,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import {
  facturaConRetencion,
  LINEA_GRANDE,
  notaDeCredito,
  retencionesDe,
  unicaRetencionDe,
} from '../../../pruebas/ayudas-de-retenciones.soporte.js';
import {
  armarEscenarioDeVentas,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { AVISO_DEL_ISR_DE_LA_FACTURA_ESPECIAL } from './retenciones-al-registrar.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

describe('retenciones esperadas al registrar', () => {
  it('una factura a un cliente agente guarda la retención esperada con su base, tasa y período del mes de la factura', async () => {
    const factura = await facturaConRetencion(e);

    expect(unicaRetencionDe(e, factura.id)).toMatchObject({
      regla: 'iva_otro_agente',
      impuesto: 'iva',
      origen: 'calculada',
      base: 120_000,
      porcentaje: 1500,
      montoPropuesto: 18_000,
      monto: 18_000,
      montoAntesDeNotas: 18_000,
      esIndebida: false,
      constanciaId: null,
      periodoDeAplicacion: '2026-03-01',
      estado: 'vigente',
    });
  });

  it('sin datos fiscales del cliente (o sin cliente) no se espera ninguna retención', async () => {
    const sinDatos = await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }));
    const sinCliente = await e.registrar.ejecutar(
      e.operador,
      solicitudDeVenta({ clienteId: null, lineas: [LINEA_GRANDE] }),
    );

    expect(e.retenciones.todas()).toEqual([]);
    expect(sinDatos.documento.retenciones).toEqual([]);
    expect(sinCliente.documento.estado).toBe('vigente');
  });

  it('la nota de débito no propone retención, aunque el cliente sea agente', async () => {
    const factura = await facturaConRetencion(e);

    await e.registrar.ejecutar(
      e.operador,
      solicitudDeVenta({ tipo: 'nota_de_debito', documentoAfectadoId: factura.id, serie: 'D', lineas: [LINEA_GRANDE] }),
    );

    expect(e.retenciones.todas()).toHaveLength(1);
  });

  it('usa el régimen de la empresa en el mes: una empresa agente de IVA no sufre retención de IVA', async () => {
    e.historial.regimen = { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: true };

    await facturaConRetencion(e);

    expect(e.retenciones.todas()).toEqual([]);
  });
});

describe('factura especial recibida', () => {
  const especial = (cambios = {}) =>
    solicitudDeVenta({
      tipo: 'factura_especial_recibida',
      serie: 'ESP',
      numero: '9',
      lineas: [LINEA_GRANDE],
      ...cambios,
    });

  it('guarda las dos retenciones del comprador, ligadas a su constancia que es el propio documento', async () => {
    const { documento, avisos } = await e.registrar.ejecutar(e.operador, especial());

    const retenciones = retencionesDe(e, documento.id);
    expect(retenciones.map((r) => [r.regla, r.origen, r.monto])).toEqual([
      ['iva_factura_especial', 'factura_especial', 120_000],
      ['isr_factura_especial', 'factura_especial', 50_000],
    ]);
    const constancias = [...e.constancias.guardadas.values()];
    expect(constancias.map((c) => [c.impuesto, c.numero, c.total, c.esElDocumento, c.fecha])).toEqual([
      ['iva', 'ESP-9', 120_000, true, '2026-03-15'],
      ['isr', 'ESP-9', 50_000, true, '2026-03-15'],
    ]);
    expect(retenciones.every((r) => r.constanciaId !== null)).toBe(true);
    expect(avisos).toContain(AVISO_DEL_ISR_DE_LA_FACTURA_ESPECIAL);
  });

  it('sin cliente no se sabe quién retuvo: se rechaza y no queda nada guardado', async () => {
    await expect(e.registrar.ejecutar(e.operador, especial({ clienteId: null }))).rejects.toThrow(
      FacturaEspecialSinCliente,
    );

    expect(e.repositorio.guardados.size).toBe(0);
    expect(e.retenciones.todas()).toEqual([]);
  });

  it('anularla anula sus retenciones y su constancia; eliminarla las borra', async () => {
    const anulable = await e.registrar.ejecutar(e.operador, especial());
    const eliminable = await e.registrar.ejecutar(e.operador, especial({ numero: '10' }));

    await e.anular.ejecutar(e.operador, {
      documentoId: anulable.documento.id,
      causa: 'error_de_captura',
      motivo: 'Se capturó mal',
    });
    await e.eliminar.ejecutar(e.operador, eliminable.documento.id);

    expect(retencionesDe(e, anulable.documento.id).map((r) => r.estado)).toEqual(['anulada', 'anulada']);
    expect([...e.constancias.guardadas.values()].map((c) => c.estado)).toEqual(['anulada', 'anulada']);
    expect(retencionesDe(e, eliminable.documento.id)).toEqual([]);
  });
});

describe('ajuste proporcional por nota de crédito', () => {
  it('rebaja la retención en proporción, con el motivo de la nota y la auditoría `ajustar`', async () => {
    const factura = await facturaConRetencion(e);

    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00'));

    expect(unicaRetencionDe(e, factura.id)).toMatchObject({
      monto: 9_000,
      montoPropuesto: 18_000,
      montoAntesDeNotas: 18_000,
      motivoDelAjuste: 'Ajuste por la nota de crédito N-1',
    });
    expect(e.auditoria.acciones()).toEqual(['libro-de-ventas.retenciones:ajustar']);
  });

  it('dos notas se calculan siempre desde el monto de antes de las notas', async () => {
    const factura = await facturaConRetencion(e);

    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00', '1'));
    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '2800.00', '2'));

    expect(unicaRetencionDe(e, factura.id).monto).toBe(4_500);
  });

  it('un ajuste a mano con notas vigentes guarda el monto equivalente sin notas, y no se descuentan dos veces', async () => {
    const factura = await facturaConRetencion(e);
    const retencion = unicaRetencionDe(e, factura.id);
    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00', '1'));

    await e.ajustarRetencion.ejecutar(e.operador, {
      retencionId: retencion.id,
      monto: '70.00',
      motivo: 'Retuvo menos',
    });
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ monto: 7_000, montoAntesDeNotas: 14_000 });
    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '2800.00', '2'));

    expect(unicaRetencionDe(e, factura.id).monto).toBe(3_500);
  });

  it('una retención informada sobre una factura con notas guarda su equivalente sin notas', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;
    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00', '1'));
    await e.informar.ejecutar(e.operador, {
      documentoId: factura.id,
      regla: 'iva_sector_publico',
      base: '5000.00',
      monto: '50.00',
    });
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ monto: 5_000, montoAntesDeNotas: 10_000 });

    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '2800.00', '2'));

    expect(unicaRetencionDe(e, factura.id).monto).toBe(2_500);
  });

  it('el IVA de un agente sin constancia se ajusta por la nota aunque el mes de la factura esté declarado', async () => {
    const factura = await facturaConRetencion(e);
    e.control.declarados.add('2026-03-01');

    await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00'));

    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ monto: 9_000, montoPropuesto: 18_000 });
  });

  it('una retención del ISR de un período declarado no se ajusta por la nota: queda igual y se avisa', async () => {
    const factura = await facturaConRetencion(e);
    e.retenciones.guardadas.get(unicaRetencionDe(e, factura.id).id)!.regla = 'isr_opcional_simplificado';
    e.control.declarados.add('2026-03-01');

    const { avisos } = await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00'));

    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ monto: 18_000, motivoDelAjuste: null });
    expect(avisos.join(' ')).toContain('2026-03');
    expect(e.auditoria.acciones()).toEqual([]);
  });

  it('conserva el monto propuesto y el ajuste a mano: al quitar las notas vuelve a su monto con el motivo manual', async () => {
    const factura = await facturaConRetencion(e);
    const { id } = unicaRetencionDe(e, factura.id);
    await e.ajustarRetencion.ejecutar(e.operador, {
      retencionId: id,
      monto: '150.00',
      motivo: 'el cliente retuvo menos',
    });

    const nota = await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00'));
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({
      monto: 7_500,
      montoPropuesto: 18_000,
      motivoDelAjuste: 'Ajuste por la nota de crédito N-1 | el cliente retuvo menos',
    });

    await e.anular.ejecutar(e.operador, { documentoId: nota.documento.id, causa: 'error_de_captura', motivo: 'x' });
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({
      monto: 15_000,
      montoPropuesto: 18_000,
      motivoDelAjuste: 'el cliente retuvo menos',
    });
  });

  it('al anular la nota la retención vuelve a su monto; con otra nota vigente, se recalcula con ella', async () => {
    const factura = await facturaConRetencion(e);
    const primera = await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '5600.00', '1'));
    const segunda = await e.registrar.ejecutar(e.operador, notaDeCredito(factura.id, '2800.00', '2'));

    await e.anular.ejecutar(e.operador, { documentoId: primera.documento.id, causa: 'error_de_captura', motivo: 'x' });
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({
      monto: 13_500,
      motivoDelAjuste: MOTIVO_DE_LAS_NOTAS_VIGENTES,
    });

    await e.eliminar.ejecutar(e.operador, segunda.documento.id);
    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ monto: 18_000, motivoDelAjuste: null });
  });

  it('no toca la que ya tiene constancia, y avisa de la que el cliente ya descontó sin constancia', async () => {
    const conConstancia = await facturaConRetencion(e);
    const descontada = await facturaConRetencion(e, { numero: '77' });
    const [original] = retencionesDe(e, conConstancia.id);
    e.retenciones.guardadas.get(original!.id)!.constanciaId = 'constancia';
    const [otra] = retencionesDe(e, descontada.id);
    await e.retenciones.marcarDescontada(otra!.id, { cobroId: 'cobro', fecha: '2026-04-02' });

    const respuesta = await e.registrar.ejecutar(e.operador, notaDeCredito(descontada.id, '5600.00'));
    await e.registrar.ejecutar(e.operador, notaDeCredito(conConstancia.id, '5600.00', '2'));

    expect(unicaRetencionDe(e, conConstancia.id).monto).toBe(18_000);
    expect(unicaRetencionDe(e, descontada.id).monto).toBe(18_000);
    expect(respuesta.avisos).toContainEqual(expect.stringContaining('ya descontó esa retención'));
  });
});

describe('anular o eliminar un documento con retenciones', () => {
  it('anular anula las retenciones sin constancia y deja «por resolver» la que tiene constancia, con aviso', async () => {
    const sinConstancia = await facturaConRetencion(e);
    const conConstancia = await facturaConRetencion(e, { numero: '78' });
    e.retenciones.guardadas.get(retencionesDe(e, conConstancia.id)[0]!.id)!.constanciaId = 'constancia';

    const libre = await e.anular.ejecutar(e.operador, {
      documentoId: sinConstancia.id,
      causa: 'error_de_captura',
      motivo: 'x',
    });
    const resuelta = await e.anular.ejecutar(e.operador, {
      documentoId: conConstancia.id,
      causa: 'error_de_captura',
      motivo: 'x',
    });

    expect(unicaRetencionDe(e, sinConstancia.id).estado).toBe('anulada');
    expect(libre.avisos).toEqual([]);
    expect(unicaRetencionDe(e, conConstancia.id).estado).toBe('vigente');
    expect(resuelta.avisos).toEqual([expect.stringContaining('tiene constancia')]);
  });

  it('eliminar borra las retenciones, pero no si alguna tiene constancia del cliente', async () => {
    const limpio = await facturaConRetencion(e);
    const amparado = await facturaConRetencion(e, { numero: '79' });
    e.retenciones.guardadas.get(retencionesDe(e, amparado.id)[0]!.id)!.constanciaId = 'constancia';

    await e.eliminar.ejecutar(e.operador, limpio.id);
    await expect(e.eliminar.ejecutar(e.operador, amparado.id)).rejects.toThrow(RetencionConConstancia);

    expect(retencionesDe(e, limpio.id)).toEqual([]);
    expect(retencionesDe(e, amparado.id)).toHaveLength(1);
  });
});
