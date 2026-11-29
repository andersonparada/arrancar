/**
 * Retenciones recibidas (LV-3) por la API: las esperadas al registrar, el ajuste proporcional por nota de crédito,
 * informar, ajustar, anular y cambiar el período, la factura especial recibida, la auditoría, los permisos y el
 * aislamiento entre cuentas.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import {
  hacerAgenteElCliente,
  RUTA_CONSTANCIAS as CONSTANCIAS,
  RUTA_RETENCIONES as RETENCIONES,
} from './soporte/escenario-de-retenciones-de-venta.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;

const propietario = () => escenario.cuenta.propietario;
const registrar = async (cambios: Record<string, unknown> = {}) => {
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total: '11200.00' }];
  const respuesta = await propietario().post(RUTA, documentoDeVentaDePrueba(escenario, { lineas, ...cambios }));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { documento: { id: string; retenciones: Array<Record<string, any>> }; avisos: string[] };
};
const auditoriaDe = (accion: string) =>
  consultar<{ registro_id: string; motivo: string | null; anterior: Record<string, any> }>(
    "select registro_id, motivo, anterior from core.auditoria where recurso = 'libro-de-ventas.retenciones' and accion = $1 and cuenta_id = $2 order by creado_en",
    [accion, escenario.cuenta.cuentaId],
  );
const retencionesDe = async (documentoId: string) =>
  (await propietario().get(`${RETENCIONES}?documentoId=${documentoId}&estado=todos`)).cuerpo as Array<
    Record<string, any>
  >;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasretenciones');
  await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro' });
});

afterAll(() => vi.restoreAllMocks());

describe('retenciones esperadas', () => {
  it('una factura a un cliente agente trae su retención esperada en la ficha y en la lista', async () => {
    const { documento } = await registrar({ serie: 'ESP', numero: '1' });

    const lista = await retencionesDe(documento.id);
    const ficha = await propietario().get(`${RUTA}/${documento.id}`);

    expect(documento.retenciones).toEqual([
      expect.objectContaining({
        regla: 'iva_otro_agente',
        nombreDeLaRegla: 'IVA otro agente',
        impuesto: 'iva',
        origen: 'calculada',
        base: '1200.00',
        porcentaje: '15.00',
        montoPropuesto: '180.00',
        monto: '180.00',
        esIndebida: false,
        constanciaId: null,
        estado: 'vigente',
        estadoVisible: 'esperada',
      }),
    ]);
    expect(lista).toEqual(documento.retenciones);
    expect(ficha.cuerpo.retenciones).toEqual(documento.retenciones);
    expect(documento.retenciones[0]!.periodoDeAplicacion).toBe(primerDiaDelMes(0));
  });

  it('una venta sin cliente (consumidor final) no deja ninguna', async () => {
    const otro = await registrar({ serie: 'ESP', numero: '2', clienteId: null });

    expect(otro.documento.retenciones).toEqual([]);
  });

  it('en la base la retención guarda su porcentaje como porcentaje y sus montos en quetzales', async () => {
    const { documento } = await registrar({ serie: 'ESP', numero: '3' });

    const filas = await consultar<{
      porcentaje: string;
      monto: string;
      monto_antes_de_notas: string;
      cuenta_id: string;
    }>(
      'select porcentaje, monto, monto_antes_de_notas, cuenta_id from libro_de_ventas.retenciones_recibidas where documento_id = $1',
      [documento.id],
    );

    expect(filas).toEqual([
      { porcentaje: '15.00', monto: '180.00', monto_antes_de_notas: '180.00', cuenta_id: escenario.cuenta.cuentaId },
    ]);
  });
});

describe('nota de crédito', () => {
  const nota = (facturaId: string, total: string, numero: string) =>
    registrar({
      tipo: 'nota_de_credito',
      documentoAfectadoId: facturaId,
      serie: 'NC',
      numero,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total }],
    });

  it('rebaja la retención en proporción, y al anular la nota vuelve a su monto', async () => {
    const { documento } = await registrar({ serie: 'NCR', numero: '1' });

    const primera = await nota(documento.id, '5600.00', '1');
    const [ajustada] = await retencionesDe(documento.id);
    await propietario().post(`${RUTA}/${primera.documento.id}/anular`, { causa: 'error_de_captura', motivo: 'Mal' });
    const [restaurada] = await retencionesDe(documento.id);

    expect(ajustada).toMatchObject({
      monto: '90.00',
      montoPropuesto: '180.00',
      motivoDelAjuste: 'Ajuste por la nota de crédito NC-1',
    });
    expect(restaurada).toMatchObject({ monto: '180.00', motivoDelAjuste: null });
    const auditadas = await auditoriaDe('ajustar');
    expect(auditadas.filter((fila) => fila.registro_id === ajustada!.id).map((fila) => fila.anterior.monto)).toEqual([
      '180.00',
      '90.00',
    ]);
  });

  it('la retención que ya tiene constancia no se toca', async () => {
    const { documento } = await registrar({ serie: 'NCR', numero: '2' });
    const [retencion] = documento.retenciones;
    const constancia = await propietario().post(CONSTANCIAS, {
      clienteId: escenario.clienteId,
      impuesto: 'iva',
      numero: 'NC-CON',
      fecha: primerDiaDelMes(0),
      total: '180.00',
      retencionIds: [retencion!.id],
    });

    await nota(documento.id, '5600.00', '2');
    const [intacta] = await retencionesDe(documento.id);

    expect(constancia.estado, JSON.stringify(constancia.cuerpo)).toBe(201);
    expect(intacta).toMatchObject({ monto: '180.00', estadoVisible: 'con_constancia' });
  });
});

describe('informar, ajustar, anular y cambiar el período', () => {
  const informar = (documentoId: string, cambios: Record<string, unknown> = {}) =>
    propietario().post(RETENCIONES, {
      documentoId,
      regla: 'iva_sector_publico',
      base: '1200.00',
      monto: '300.00',
      ...cambios,
    });

  it('se informa, se ajusta con motivo, se cambia de período y se anula, con su auditoría', async () => {
    const { documento } = await registrar({ serie: 'INF', numero: '1', clienteId: escenario.clienteId });
    const informada = await informar(documento.id);
    const id = informada.cuerpo.resultado.id as string;

    const ajustada = await propietario().post(`${RETENCIONES}/${id}/ajustar`, {
      monto: '250.00',
      motivo: 'Retuvo menos',
    });
    const movida = await propietario().post(`${RETENCIONES}/${id}/periodo`, {
      periodo: primerDiaDelMes(1),
      motivo: 'Mes correcto',
    });
    const anulada = await propietario().post(`${RETENCIONES}/${id}/anular`, { motivo: 'Era un error' });

    expect(informada.estado).toBe(201);
    expect(informada.cuerpo.resultado).toMatchObject({ origen: 'informada', estadoVisible: 'informada' });
    expect(ajustada.cuerpo.resultado).toMatchObject({ monto: '250.00', montoPropuesto: '300.00' });
    expect(movida.cuerpo.resultado.periodoDeAplicacion).toBe(primerDiaDelMes(1));
    expect(anulada.cuerpo.resultado.estado).toBe('anulada');
    expect((await auditoriaDe('ajustar')).map((f) => f.motivo)).toContain('Retuvo menos');
    expect((await auditoriaDe('corregir'))[0]?.anterior).toMatchObject({ id, periodoDeAplicacion: primerDiaDelMes(0) });
    expect((await auditoriaDe('anular'))[0]).toMatchObject({ registro_id: id, motivo: 'Era un error' });
  });

  it('rechaza lo repetido, lo indebido de forma clara y las reglas que calcula el sistema', async () => {
    const { documento } = await registrar({ serie: 'INF', numero: '2' });
    await informar(documento.id);

    const repetida = await informar(documento.id);
    const sistema = await informar(documento.id, { regla: 'iva_tarjeta' });
    const isr = await informar(documento.id, { regla: 'isr_opcional_simplificado' });

    expect(repetida.cuerpo.error.codigo).toBe('retencion_repetida');
    expect(sistema.estado).toBe(400);
    expect(isr.cuerpo.resultado.esIndebida).toBe(true);
    expect(isr.cuerpo.avisos).toEqual([expect.stringContaining('Retención indebida')]);
  });

  it('anular una retención con constancia se rechaza hasta anular la constancia', async () => {
    const { documento } = await registrar({ serie: 'INF', numero: '3' });
    const [retencion] = documento.retenciones;
    const constancia = await propietario().post(CONSTANCIAS, {
      clienteId: escenario.clienteId,
      impuesto: 'iva',
      numero: 'INF-3',
      fecha: primerDiaDelMes(0),
      total: '180.00',
      retencionIds: [retencion!.id],
    });

    const rechazo = await propietario().post(`${RETENCIONES}/${retencion!.id}/anular`, { motivo: 'x' });
    await propietario().post(`${CONSTANCIAS}/${constancia.cuerpo.resultado.id}/anular`, { motivo: 'x' });
    const anulada = await propietario().post(`${RETENCIONES}/${retencion!.id}/anular`, { motivo: 'x' });

    expect(rechazo.cuerpo.error.codigo).toBe('retencion_con_constancia');
    expect(anulada.estado).toBe(200);
  });
});
