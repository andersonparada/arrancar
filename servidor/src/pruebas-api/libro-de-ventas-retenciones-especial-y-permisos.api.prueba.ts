/**
 * Retenciones recibidas (LV-3) por la API, segunda parte: la factura especial recibida, eliminar el documento y los
 * permisos con el aislamiento entre cuentas.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  hacerAgenteElCliente,
  RUTA_CONSTANCIAS as CONSTANCIAS,
  RUTA_RETENCIONES as RETENCIONES,
} from './soporte/escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
let ajeno: EscenarioDeVentas;

const propietario = () => escenario.cuenta.propietario;
const registrar = async (cambios: Record<string, unknown> = {}) => {
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total: '11200.00' }];
  const respuesta = await propietario().post(RUTA, documentoDeVentaDePrueba(escenario, { lineas, ...cambios }));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { documento: { id: string; retenciones: Array<Record<string, any>> }; avisos: string[] };
};
const retencionesDe = async (documentoId: string) =>
  (await propietario().get(`${RETENCIONES}?documentoId=${documentoId}&estado=todos`)).cuerpo as Array<
    Record<string, any>
  >;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasretencionesdos');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventasretencionesdosajeno');
  await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro' });
});

afterAll(() => vi.restoreAllMocks());

describe('factura especial recibida', () => {
  it('guarda las dos retenciones con su constancia (el propio documento) y se anulan con ella', async () => {
    const { documento, avisos } = await registrar({
      tipo: 'factura_especial_recibida',
      serie: 'FES',
      numero: '1',
      confirmar: { motivo: 'Prueba de la factura especial' },
    });

    const constancias = await propietario().get(CONSTANCIAS);
    const propias = (constancias.cuerpo as Array<Record<string, any>>)
      .filter((c) => c.numero === 'FES-1')
      .sort((a, b) => b.impuesto.localeCompare(a.impuesto));
    await propietario().post(`${RUTA}/${documento.id}/anular`, { causa: 'error_de_captura', motivo: 'Mal' });

    expect(documento.retenciones.map((r) => [r.regla, r.origen, r.monto, r.estadoVisible])).toEqual([
      ['iva_factura_especial', 'factura_especial', '1200.00', 'con_constancia'],
      ['isr_factura_especial', 'factura_especial', '500.00', 'con_constancia'],
    ]);
    expect(propias.map((c) => [c.impuesto, c.total, c.esElDocumento])).toEqual([
      ['iva', '1200.00', true],
      ['isr', '500.00', true],
    ]);
    expect(avisos).toContainEqual(expect.stringContaining('informativo'));
    expect((await retencionesDe(documento.id)).map((r) => r.estado)).toEqual(['anulada', 'anulada']);
  });

  it('sin cliente se rechaza con su código y no deja nada guardado', async () => {
    const respuesta = await propietario().post(
      RUTA,
      documentoDeVentaDePrueba(escenario, {
        tipo: 'factura_especial_recibida',
        serie: 'FES',
        numero: '2',
        clienteId: null,
        confirmar: { motivo: 'Prueba de la factura especial' },
      }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('factura_especial_sin_cliente');
  });
});

describe('eliminar el documento', () => {
  it('borra sus retenciones; con constancia del cliente no se puede', async () => {
    const limpio = await registrar({ serie: 'ELI', numero: '1' });
    const amparado = await registrar({ serie: 'ELI', numero: '2' });
    await propietario().post(CONSTANCIAS, {
      clienteId: escenario.clienteId,
      impuesto: 'iva',
      numero: 'ELI-2',
      fecha: primerDiaDelMes(0),
      total: '180.00',
      retencionIds: [amparado.documento.retenciones[0]!.id],
    });

    const eliminado = await propietario().delete(`${RUTA}/${limpio.documento.id}`);
    const rechazado = await propietario().delete(`${RUTA}/${amparado.documento.id}`);

    expect(eliminado.estado).toBe(200);
    expect(await retencionesDe(limpio.documento.id)).toEqual([]);
    expect(rechazado.cuerpo.error.codigo).toBe('retencion_con_constancia');
  });
});

describe('permisos y aislamiento', () => {
  it('cada acción pide su permiso y lo de otra cuenta no se ve', async () => {
    const { documento } = await registrar({ serie: 'PER', numero: '1' });
    const [retencion] = documento.retenciones;
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lectora',
      apellidos: 'Retenciones',
      permisos: ['libro-de-ventas.retenciones.ver'],
    });

    const lista = await lector.get(RETENCIONES);
    const ajuste = await lector.post(`${RETENCIONES}/${retencion!.id}/ajustar`, { monto: '1.00', motivo: 'x' });
    const anulacion = await lector.post(`${RETENCIONES}/${retencion!.id}/anular`, { motivo: 'x' });
    const informar = await lector.post(RETENCIONES, {
      documentoId: documento.id,
      regla: 'iva_otro_agente',
      base: '1',
      monto: '1',
    });
    const ajena = await ajeno.cuenta.propietario.get(`${RETENCIONES}?documentoId=${documento.id}`);
    const ajenaAjuste = await ajeno.cuenta.propietario.post(`${RETENCIONES}/${retencion!.id}/ajustar`, {
      monto: '1.00',
      motivo: 'x',
    });

    expect(lista.estado).toBe(200);
    expect([ajuste.estado, anulacion.estado, informar.estado]).toEqual([403, 403, 403]);
    expect(ajena.cuerpo).toEqual([]);
    expect(ajenaAjuste.estado).toBe(404);
  });
});
