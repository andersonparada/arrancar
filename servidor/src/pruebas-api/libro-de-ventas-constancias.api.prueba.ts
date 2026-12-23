/**
 * Constancias de retención (LV-3) por la API: registrar con su período de aplicación y el mes declarado, anular, el
 * archivo (subir, reemplazar y abrir con cabeceras seguras), las órdenes de la cartera, permisos y aislamiento.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { apagarElBloqueo, declarar, reabrir, RUTA_PERIODOS } from './soporte/escenario-de-periodos.js';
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
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
let ajeno: EscenarioDeVentas;
let operador: Operador;

const propietario = () => escenario.cuenta.propietario;
const MES_PASADO = primerDiaDelMes(-2);
const el10 = (mes: string) => `${mes.slice(0, 8)}10`;

/** Una factura de Q11,200.00 al cliente agente; devuelve su documento y su única retención esperada (Q180.00). */
async function facturaConRetencion(numero: string, cambios: Record<string, unknown> = {}) {
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total: '11200.00' }];
  const respuesta = await propietario().post(
    RUTA,
    documentoDeVentaDePrueba(escenario, { lineas, serie: 'CON', numero, ...cambios }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { documentoId: respuesta.cuerpo.documento.id as string, retencion: respuesta.cuerpo.documento.retenciones[0] };
}

const constancia = (retencionIds: string[], cambios: Record<string, unknown> = {}) => ({
  clienteId: escenario.clienteId,
  impuesto: 'iva',
  numero: 'C-1',
  fecha: HOY,
  total: '180.00',
  retencionIds,
  ...cambios,
});

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasconstancias');
  ajeno = await prepararEscenarioDeVentas(entorno, 'ventasconstanciasajeno');
  await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro' });
  const [usuario] = await consultar<{ id: string }>('select id from core.usuarios where usuario = $1', [
    escenario.cuenta.usuario,
  ]);
  const { cuentaId, empresaId } = escenario.cuenta;
  operador = { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };
});

afterAll(() => vi.restoreAllMocks());

describe('registrar una constancia', () => {
  it('liga la retención, le pone el mes de la factura y la muestra con su detalle', async () => {
    const { documentoId, retencion } = await facturaConRetencion('1', { fechaEmision: el10(primerDiaDelMes(-1)) });

    const respuesta = await propietario().post(CONSTANCIAS, constancia([retencion.id]));
    const detalle = await propietario().get(`${CONSTANCIAS}/${respuesta.cuerpo.resultado.id}`);
    const lista = await propietario().get(`${CONSTANCIAS}?impuesto=iva`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.resultado).toMatchObject({ numero: 'C-1', total: '180.00', tieneArchivo: false });
    expect(detalle.cuerpo.retenciones).toEqual([
      expect.objectContaining({
        id: retencion.id,
        periodoDeAplicacion: primerDiaDelMes(-1),
        estadoVisible: 'con_constancia',
      }),
    ]);
    expect(lista.cuerpo.map((c: { id: string }) => c.id)).toContain(respuesta.cuerpo.resultado.id);
    expect((await propietario().get(`${RETENCIONES}?documentoId=${documentoId}`)).cuerpo[0].constanciaId).toBe(
      respuesta.cuerpo.resultado.id,
    );
  });

  it('si la suma no cuadra, si el número se repite o si ya tiene constancia, responde con su código', async () => {
    const { retencion } = await facturaConRetencion('2');
    const otra = await facturaConRetencion('3');

    const noCuadra = await propietario().post(
      CONSTANCIAS,
      constancia([retencion.id], { numero: 'C-2', total: '200.00' }),
    );
    await propietario().post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-2' }));
    const repetida = await propietario().post(CONSTANCIAS, constancia([otra.retencion.id], { numero: 'C-2' }));
    const yaAmparada = await propietario().post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-4' }));

    expect(noCuadra.cuerpo.error).toMatchObject({ codigo: 'constancia_no_cuadra', detalles: { diferencia: '20.00' } });
    expect(repetida.cuerpo.error.codigo).toBe('constancia_repetida');
    expect(yaAmparada.cuerpo.error.codigo).toBe('retenciones_de_la_constancia_invalidas');
  });

  it('con el mes de la factura declarado se pregunta hasta escoger, y el otro mes pide motivo', async () => {
    const { retencion } = await facturaConRetencion('4', { fechaEmision: el10(MES_PASADO) });
    const pedida = constancia([retencion.id], { numero: 'C-DEC' });
    expect((await declarar(propietario(), MES_PASADO)).estado).toBe(200);
    await propietario().post(`${RUTA_PERIODOS}/control/encender`, { motivo: 'Prueba' });

    const rechazada = await propietario().post(CONSTANCIAS, pedida);
    const porReabrir = await propietario().post(CONSTANCIAS, { ...pedida, mesElegido: 'factura' });
    const sinMotivo = await propietario().post(CONSTANCIAS, { ...pedida, mesElegido: 'constancia' });
    const escogida = await propietario().post(CONSTANCIAS, {
      ...pedida,
      mesElegido: 'constancia',
      motivoDelPeriodo: 'Lo indicó el contador',
    });
    await apagarElBloqueo(propietario(), 'Fin de la prueba');
    await reabrir(propietario(), MES_PASADO);

    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'periodo_de_aplicacion_declarado',
      detalles: { razon: 'elegir' },
    });
    expect(porReabrir.cuerpo.error.detalles.razon).toBe('reabrir');
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_del_ajuste_obligatorio');
    expect(escogida.estado, JSON.stringify(escogida.cuerpo)).toBe(201);
    expect(escogida.cuerpo.resultado.retenciones[0].periodoDeAplicacion).toBe(`${HOY.slice(0, 7)}-01`);
    const auditoria = await consultar<{ motivo: string }>(
      "select motivo from core.auditoria where recurso = 'libro-de-ventas.retenciones' and accion = 'corregir' and registro_id = $1",
      [retencion.id],
    );
    expect(auditoria).toEqual([{ motivo: 'Lo indicó el contador' }]);
  });
});

describe('anular una constancia', () => {
  it('suelta las retenciones, queda auditada y el número se puede volver a usar', async () => {
    const { retencion } = await facturaConRetencion('5');
    const creada = await propietario().post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-ANU' }));
    const id = creada.cuerpo.resultado.id as string;

    const anulada = await propietario().post(`${CONSTANCIAS}/${id}/anular`, { motivo: 'Se capturó mal' });
    const otraVez = await propietario().post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-ANU' }));
    const auditoria = await consultar<{ motivo: string; anterior: { retenciones: unknown[] } }>(
      "select motivo, anterior from core.auditoria where recurso = 'libro-de-ventas.constancias' and accion = 'anular' and registro_id = $1",
      [id],
    );

    expect(anulada.cuerpo.resultado).toMatchObject({ estado: 'anulada' });
    expect(anulada.cuerpo.resultado.retenciones[0].constanciaId).toBeNull();
    expect(otraVez.estado).toBe(201);
    expect(auditoria).toEqual([expect.objectContaining({ motivo: 'Se capturó mal' })]);
    expect(auditoria[0]!.anterior.retenciones).toHaveLength(1);
  });
});

describe('archivo de la constancia', () => {
  it('se sube (foto), se reemplaza, se abre con cabeceras seguras y no se sirve por la ruta de otro módulo', async () => {
    const { retencion } = await facturaConRetencion('6');
    const creada = await propietario().post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-ARC' }));
    const id = creada.cuerpo.resultado.id as string;
    const ruta = `${CONSTANCIAS}/${id}/archivo`;

    const sinArchivo = await propietario().get(ruta);
    const subida = await propietario().subirImagen('POST', ruta, await crearImagenPng(80, 60));
    const reemplazo = await propietario().subirImagen('POST', ruta, await crearImagenPng(90, 70));
    const abierto = await propietario().get(ruta);
    const archivos = await consultar<{ id: string; recurso_dueno: string }>(
      'select id, recurso_dueno from core.archivos where empresa_id = $1 and recurso_dueno is not null',
      [escenario.cuenta.empresaId],
    );

    expect(sinArchivo.estado).toBe(404);
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(subida.cuerpo).toMatchObject({ id, tieneArchivo: true });
    expect(JSON.stringify(subida.cuerpo)).not.toContain('ruta');
    expect(reemplazo.estado).toBe(200);
    expect(abierto.estado).toBe(200);
    expect(abierto.cabeceras['content-type']).toContain('image/webp');
    expect(abierto.cabeceras['content-disposition']).toBe('inline; filename="constancia.webp"');
    expect(abierto.cabeceras['cache-control']).toContain('no-store');
    expect(archivos.filter((a) => a.recurso_dueno === 'libro-de-ventas.constancias')).toHaveLength(1);
  });

  it('no se sube a una anulada ni un archivo que no es un documento, y otra cuenta no lo abre', async () => {
    const { retencion } = await facturaConRetencion('7');
    const creada = await propietario().post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-INV' }));
    const id = creada.cuerpo.resultado.id as string;
    const texto = { nombreArchivo: 'x.txt', tipoMime: 'text/plain', contenido: Buffer.from('no soy una imagen') };

    const invalido = await propietario().subirImagen('POST', `${CONSTANCIAS}/${id}/archivo`, texto);
    await propietario().subirImagen('POST', `${CONSTANCIAS}/${id}/archivo`, await crearImagenPng());
    const ajena = await ajeno.cuenta.propietario.get(`${CONSTANCIAS}/${id}/archivo`);
    await propietario().post(`${CONSTANCIAS}/${id}/anular`, { motivo: 'x' });
    const alAnulada = await propietario().subirImagen('POST', `${CONSTANCIAS}/${id}/archivo`, await crearImagenPng());
    const conservado = await propietario().get(`${CONSTANCIAS}/${id}/archivo`);

    expect(invalido.estado).toBe(400);
    expect(ajena.estado).toBe(404);
    expect(alAnulada.cuerpo.error.codigo).toBe('constancia_anulada');
    expect(conservado.estado).toBe(200);
  });
});

describe('órdenes de la cartera', () => {
  it('retenciones_del_cliente, registrar_retencion_recibida y marcar_retencion_descontada', async () => {
    const { documentoId, retencion } = await facturaConRetencion('8');

    const registrada = await mediador.enviar(operador, 'libro-de-ventas.registrar_retencion_recibida', {
      documentoId,
      clienteId: escenario.clienteId,
      regla: 'iva_sector_publico',
      baseCentavos: 120_000,
      montoCentavos: 30_000,
    });
    await mediador.enviar(operador, 'libro-de-ventas.marcar_retencion_descontada', {
      retencionId: retencion.id,
      cobroId: crypto.randomUUID(),
      fecha: HOY,
    });
    const delCliente = await mediador.enviar(operador, 'libro-de-ventas.retenciones_del_cliente', {
      clienteId: escenario.clienteId,
      documentoIds: [documentoId],
    });
    const anulacion = await propietario().post(`${RETENCIONES}/${retencion.id}/anular`, { motivo: 'x' });
    await mediador.enviar(operador, 'libro-de-ventas.marcar_retencion_descontada', {
      retencionId: retencion.id,
      cobroId: null,
      fecha: null,
    });

    expect(registrada.avisos).toEqual([]);
    expect(delCliente.map((r) => [r.retencionId, r.montoCentavos])).toEqual([[registrada.retencionId, 30_000]]);
    expect(anulacion.cuerpo.error.codigo).toBe('retencion_aplicada');
  });
});

describe('permisos', () => {
  it('registrar y anular constancias piden `retenciones.constancias`; ver las constancias, `retenciones.ver`', async () => {
    const { retencion } = await facturaConRetencion('9');
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Constancias',
      permisos: ['libro-de-ventas.retenciones.ver'],
    });

    const lista = await lector.get(CONSTANCIAS);
    const registro = await lector.post(CONSTANCIAS, constancia([retencion.id], { numero: 'C-PER' }));
    const subida = await lector.subirImagen(
      'POST',
      `${CONSTANCIAS}/${crypto.randomUUID()}/archivo`,
      await crearImagenPng(),
    );

    expect(lista.estado).toBe(200);
    expect([registro.estado, subida.estado]).toEqual([403, 403]);
  });
});
