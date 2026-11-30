/**
 * La bandeja de DTE emitidos de la SAT (LV-4): importar el .xls, completar y registrar. El mapa de columnas es el
 * supuesto del módulo: revisar con el primer cliente.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { xlsDePrueba } from '../modulos/core/intercambio/infraestructura/lectura/xls/xls-de-prueba.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  NIT_DEL_CLIENTE,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import {
  auditoriaDeEmitidos,
  ENCABEZADOS_DE_EMITIDOS,
  filaDeEmitidos,
  listarEmitidos,
  registrarEmitidos,
  ReservaDeEmitidos,
  RUTA_DTE_EMITIDOS,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';

const entorno = usarEntornoApi();
const RUTA = RUTA_DTE_EMITIDOS;
let escenario: EscenarioDeVentas;

const propietario = (): ClienteApi => escenario.cuenta.propietario;
const reserva = new ReservaDeEmitidos();
const tomar = (clase: Parameters<ReservaDeEmitidos['tomar']>[0]) => reserva.tomar(clase);
const fila = filaDeEmitidos;
const xls = xlsDeEmitidos;
const subir = subirEmitidos;
const listar = (consulta = '') => listarEmitidos(propietario(), consulta);
const registrar = (ids: string[], extra: Record<string, unknown> = {}) => registrarEmitidos(propietario(), ids, extra);
const auditoriaDe = auditoriaDeEmitidos;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasbandeja');
  await reserva.subir(propietario());
});

afterAll(() => vi.restoreAllMocks());

describe('importar el archivo de la SAT', () => {
  it('carga un .xls: crea las filas pendientes con su cliente por NIT, rechaza lo que no entra y guarda el lote', async () => {
    const respuesta = await subir(
      propietario(),
      xls([
        fila(),
        fila({ 'ID del receptor': 'CF', 'Nombre completo del receptor': '' }),
        fila({ 'Marca de anulado': 'Si' }),
        fila({ 'NIT del emisor': '1000000K' }),
      ]),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const { lote } = respuesta.cuerpo;
    expect(lote).toMatchObject({
      formato: 'xls',
      filasLeidas: 4,
      filasNuevas: 3,
      filasRechazadas: 1,
      anuladasEnLaSat: 1,
    });
    expect(lote.rechazos).toEqual([expect.objectContaining({ fila: 6, motivo: 'nit_emisor_distinto' })]);
    const filas = await listar(`?loteId=${lote.id}`);
    expect(filas).toHaveLength(3);
    expect(filas.every((f) => f.estado === 'pendiente')).toBe(true);
    expect(filas.find((f) => f.tipoDeIdentificacion === 'cf')).toMatchObject({
      nitReceptor: 'CF',
      borrador: { clienteId: null },
    });
    expect(filas.find((f) => f.nitReceptor === NIT_DEL_CLIENTE && f.estadoSat === 'vigente').borrador.clienteId).toBe(
      escenario.clienteId,
    );
    expect(filas.find((f) => f.estadoSat === 'anulado').anuladoEnLaSatEl).not.toBeNull();
  });

  it('subir otra vez el mismo archivo no cambia nada; un DTE que pasó a anulado se actualiza y se audita', async () => {
    const original = fila();
    const contenido = xls([original]);
    await subir(propietario(), contenido);
    const repetido = await subir(propietario(), contenido);
    expect(repetido.cuerpo.lote).toMatchObject({ filasNuevas: 0, filasSinCambio: 1 });
    expect(repetido.cuerpo.avisos).toContain('Este mismo archivo ya se había subido antes.');

    const anulado = await subir(propietario(), xls([original.map((c, i) => (i === 12 ? 'Sí' : c))]));

    expect(anulado.cuerpo.lote).toMatchObject({ filasActualizadas: 1, anuladasEnLaSat: 1 });
    const [guardada] = await listar(`?loteId=${anulado.cuerpo.lote.id}`);
    expect(guardada).toMatchObject({ estadoSat: 'anulado', estado: 'pendiente' });
    expect(await auditoriaDe('corregir', guardada.id)).toEqual([{ motivo: expect.stringContaining('estadoSat') }]);
  });

  it('una factura especial emitida es una compra: entra bloqueada, no se registra y se restaura bloqueada', async () => {
    const compra = tomar('compra');

    expect(compra).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'factura_especial_de_compra' });
    const intento = await registrar([compra.id]);
    expect(intento.cuerpo.resultados[0].error).toMatchObject({ codigo: 'dte_es_una_compra' });
    await propietario().post(`${RUTA}/descartar`, { ids: [compra.id], motivo: 'La llevo en compras' });
    const restaurada = await propietario().post(`${RUTA}/${compra.id}/restaurar`);
    expect(restaurada.cuerpo).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'factura_especial_de_compra' });
  });

  it('un archivo sin las columnas de la SAT da 400 con lo que falta', async () => {
    const sinSerie = xlsDePrueba([ENCABEZADOS_DE_EMITIDOS.filter((t) => t !== 'Serie'), []]);

    const respuesta = await subir(propietario(), sinSerie);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'archivo_de_la_sat_no_reconocido',
      detalles: { faltan: ['Serie'] },
    });
  });
});

describe('completar y registrar', () => {
  it('completa con las propuestas y registra: el documento sale con origen bandeja_sat y la fila queda registrada', async () => {
    const dte = tomar('normal');
    expect(dte.propuesta).toMatchObject({ clienteId: escenario.clienteId, claseFiscal: 'gravada' });

    const completada = await propietario().patch(RUTA, {
      ids: [dte.id],
      cambios: { conceptoDeIngresoId: escenario.servicioId },
      aplicarPropuestas: ['clienteId', 'claseFiscal'],
    });
    expect(completada.estado, JSON.stringify(completada.cuerpo)).toBe(200);
    expect(completada.cuerpo.elementos[0].borrador).toMatchObject({
      clienteId: escenario.clienteId,
      conceptoDeIngresoId: escenario.servicioId,
      claseFiscal: 'gravada',
    });

    const respuesta = await registrar([dte.id]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [resultado] = respuesta.cuerpo.resultados;
    expect(resultado).toMatchObject({ id: dte.id, documentoId: expect.any(String) });
    const ficha = await propietario().get(`${RUTA_DOCUMENTOS_DE_VENTA}/${resultado.documentoId}`);
    expect(ficha.cuerpo).toMatchObject({
      origen: 'bandeja_sat',
      tipoDte: 'FACT',
      clienteId: escenario.clienteId,
      autorizacionFel: dte.autorizacionFel,
      totales: { total: '1120.00', iva: '120.00', gravadoServicios: '1000.00' },
    });
    const [despues] = await listar(`?estado=registrado&busqueda=${dte.numero}`);
    expect(despues).toMatchObject({ id: dte.id, estado: 'registrado', documentoId: resultado.documentoId });
    const otraVez = await registrar([dte.id]);
    expect(otraVez.cuerpo.resultados[0].error.codigo).toBe('dte_no_esta_pendiente');
  });

  it('registra con la propuesta sin completar nada y deja un DTE anulado en la SAT sin registrar', async () => {
    const buena = tomar('normal');
    const anulada = tomar('anulada');

    const { cuerpo } = await registrar([buena.id, anulada.id]);

    expect(cuerpo.resultados[0]).toMatchObject({ id: buena.id, documentoId: expect.any(String) });
    expect(cuerpo.resultados[1].error.codigo).toBe('dte_anulado_en_la_sat');
  });

  it('crea el cliente de un NIT nuevo con lo que se confirma; sin confirmar lo pide', async () => {
    const dte = tomar('clienteNuevo');

    const sinConfirmar = await registrar([dte.id]);
    expect(sinConfirmar.cuerpo.resultados[0].error.codigo).toBe('cliente_nuevo_sin_confirmar');

    const confirmado = await registrar([dte.id], {
      clientesNuevos: { '11111119': { tipoDePersona: 'juridica', razonSocial: 'Nuevo, S.A.' } },
    });

    expect(confirmado.cuerpo.resultados[0].documentoId, JSON.stringify(confirmado.cuerpo)).toEqual(expect.any(String));
    const clientes = await consultar<{ nit: string }>(
      "select t.nit from terceros.terceros t join terceros.clientes c on c.tercero_id = t.id where t.nit = '11111119' and t.cuenta_id = $1",
      [escenario.cuenta.cuentaId],
    );
    expect(clientes).toHaveLength(1);
  });

  it('una nota necesita la factura que corrige', async () => {
    const factura = tomar('normal');
    const nota = tomar('nota');
    const documentoDeFactura = (await registrar([factura.id])).cuerpo.resultados[0].documentoId;

    const sinFactura = await registrar([nota.id]);
    await propietario().patch(RUTA, { ids: [nota.id], cambios: { documentoAfectadoId: documentoDeFactura } });
    const conFactura = await registrar([nota.id]);

    expect(sinFactura.cuerpo.resultados[0].error.codigo).toBe('dte_nota_sin_factura');
    expect(conFactura.cuerpo.resultados[0].documentoId, JSON.stringify(conFactura.cuerpo)).toEqual(expect.any(String));
  });
});
