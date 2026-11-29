import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { CLIENTE, CONCEPTO } from '../../../pruebas/escenario-de-ventas.soporte.js';
import {
  armarEscenarioDeRegistro,
  type EscenarioDeRegistro,
} from '../../../pruebas/escenario-de-registro-de-bandeja.soporte.js';

let e: EscenarioDeRegistro['e'];
let consultas: EscenarioDeRegistro['consultas'];
let autorizaciones: EscenarioDeRegistro['autorizaciones'];
let creador: EscenarioDeRegistro['creador'];
let agregar: EscenarioDeRegistro['agregar'];
let registrarFilas: EscenarioDeRegistro['registrarFilas'];

beforeEach(() => {
  ({ e, consultas, autorizaciones, creador, agregar, registrarFilas } = armarEscenarioDeRegistro());
});

describe('registrar desde la bandeja', () => {
  it('registra el documento con la propuesta (cliente por NIT, concepto y clase gravada) y enlaza la fila', async () => {
    const fila = await agregar();

    const { resultados } = await registrarFilas([fila.id.valor]);

    expect(resultados).toEqual([
      {
        id: fila.id.valor,
        documentoId: expect.any(String),
        avisos: expect.arrayContaining([expect.stringContaining('SAT')]),
      },
    ]);
    const { documentoId } = resultados[0] as { documentoId: string };
    const ficha = await e.obtener.ejecutar(e.operador, documentoId);
    expect(ficha).toMatchObject({
      origen: 'bandeja_sat',
      tipo: 'factura',
      tipoDte: 'FACT',
      clienteId: CLIENTE,
      nitReceptor: '576937K',
      autorizacionFel: fila.instantanea().autorizacionFel,
      totales: { total: '112.00', iva: '12.00', gravadoBienes: '100.00' },
    });
    expect(fila.instantanea()).toMatchObject({ estado: 'registrado', documentoId });
  });

  it('usa lo que el usuario completó antes que la propuesta', async () => {
    const otro = '55555555-5555-4555-8555-555555555555';
    e.catalogos.conceptosDeIngreso.set(otro, { id: otro, tipo: 'servicio', activo: true, claveDeSistema: null });
    const fila = await agregar({}, { conceptoDeIngresoId: otro, claseFiscal: 'gravada', tipoDeLinea: 'servicio' });

    const { resultados } = await registrarFilas([fila.id.valor]);

    const { documentoId } = resultados[0] as { documentoId: string };
    const ficha = await e.obtener.ejecutar(e.operador, documentoId);
    expect(ficha.totales).toMatchObject({ gravadoServicios: '100.00', gravadoBienes: '0.00' });
  });

  it('el consumidor final se registra sin cliente', async () => {
    const fila = await agregar({ tipoDeIdentificacion: 'cf', nitReceptor: 'CF', nombreReceptor: 'Consumidor final' });

    const { resultados } = await registrarFilas([fila.id.valor]);

    const { documentoId } = resultados[0] as { documentoId: string };
    const ficha = await e.obtener.ejecutar(e.operador, documentoId);
    expect(ficha).toMatchObject({ clienteId: null, tipoDeIdentificacion: 'cf', nitReceptor: 'CF' });
  });

  it('cada fila falla o se registra sola, con su error por código', async () => {
    const buena = await agregar();
    const sinConcepto = await agregar();
    consultas.primerConcepto = null;
    const anulada = await agregar({ estadoSat: 'anulado', anuladoEnLaSatEl: '2026-03-12' });
    const descartada = await agregar();
    descartada.descartar({ motivo: 'x', por: 'u', en: new Date() });
    const inexistente = crypto.randomUUID();
    consultas.primerConcepto = { id: CONCEPTO, tipo: 'bien' };

    const { resultados } = await registrarFilas([buena.id.valor, anulada.id.valor, descartada.id.valor, inexistente]);

    expect(resultados.map((r) => ('error' in r ? r.error.codigo : 'registrado'))).toEqual([
      'registrado',
      'dte_anulado_en_la_sat',
      'dte_no_esta_pendiente',
      'no_encontrado',
    ]);
    expect(sinConcepto.estado).toBe('pendiente');
  });

  it('sin concepto propuesto ni elegido pide el concepto', async () => {
    consultas.primerConcepto = null;
    const fila = await agregar();

    const { resultados } = await registrarFilas([fila.id.valor]);

    expect(resultados[0]).toMatchObject({ error: { codigo: 'dte_sin_concepto' } });
  });

  it('una nota necesita su factura; con ella se registra, y las facturas van antes que sus notas', async () => {
    const factura = await agregar({ fechaEmision: '2026-03-10', numero: '1' });
    const nota = await agregar({
      tipoDte: 'NCRE',
      fechaEmision: '2026-03-10',
      numero: '2',
      total: '56.00',
      iva: '6.00',
    });

    const sinFactura = await registrarFilas([nota.id.valor]);
    expect(sinFactura.resultados[0]).toMatchObject({ error: { codigo: 'dte_nota_sin_factura' } });

    const primera = await registrarFilas([factura.id.valor]);
    const { documentoId } = primera.resultados[0] as { documentoId: string };
    nota.completar({ documentoAfectadoId: documentoId });
    const conFactura = await registrarFilas([nota.id.valor]);

    expect(conFactura.resultados[0]).toMatchObject({ documentoId: expect.any(String) });
    expect(nota.instantanea().estado).toBe('registrado');
  });

  it('una compra, un DTE de otra empresa o uno anterior al inicio se bloquean y se dice por qué', async () => {
    e.empresa.datos.fechaDeInicio = '2026-03-01';
    const compra = await agregar({ tipoDte: 'FESP' });
    const ajena = await agregar();
    autorizaciones.fuera.add(ajena.instantanea().autorizacionFel);
    const vieja = await agregar({ fechaEmision: '2026-02-10' });

    const { resultados } = await registrarFilas([compra.id.valor, ajena.id.valor, vieja.id.valor]);

    expect(resultados.map((r) => ('error' in r ? r.error.codigo : 'registrado'))).toEqual([
      'dte_anterior_a_la_fecha_de_inicio',
      'dte_es_una_compra',
      'dte_registrado_en_otra_empresa',
    ]);
    expect(compra.instantanea()).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'factura_especial_de_compra' });
    expect(ajena.instantanea().motivoDeBloqueo).toBe('registrado_en_otra_empresa');
  });

  it('un bloqueo que ya no existe se libera y la fila se registra', async () => {
    const fila = await agregar();
    fila.bloquear('registrado_en_otra_empresa');

    const { resultados } = await registrarFilas([fila.id.valor]);

    expect(resultados[0]).toMatchObject({ documentoId: expect.any(String) });
    expect(fila.instantanea().estado).toBe('registrado');
  });

  it('un cliente nuevo se crea con lo que el usuario confirmó; sin confirmar o sin permiso se rechaza', async () => {
    consultas.clientes.clear();
    const fila = await agregar({ nitReceptor: '576937K', nombreReceptor: 'Nuevo' });
    const pedido = { '576937K': { tipoDePersona: 'juridica' as const, razonSocial: 'Nuevo, S.A.' } };

    const sinConfirmar = await registrarFilas([fila.id.valor]);
    expect(sinConfirmar.resultados[0]).toMatchObject({ error: { codigo: 'cliente_nuevo_sin_confirmar' } });

    creador.clienteId = CLIENTE;
    const creado = await registrarFilas([fila.id.valor], { clientesNuevos: pedido as never });

    expect(creado.resultados[0]).toMatchObject({ documentoId: expect.any(String) });
    expect(creador.pedidos[0]).toMatchObject({ nit: '576937K', puedeCrearClientes: true, pedido: pedido['576937K'] });
  });

  it('sin permiso para crear clientes dice si el NIT es nuevo o ya estaba en Terceros', async () => {
    consultas.clientes.clear();
    const fila = await agregar({ nitReceptor: '576937K' });
    creador.crear = async () => {
      throw new AccesoDenegado('No', { accion: 'agregar_papel' });
    };
    const pedido = { '576937K': { tipoDePersona: 'juridica' as const, razonSocial: 'Nuevo, S.A.' } };

    const { resultados } = await registrarFilas([fila.id.valor], { clientesNuevos: pedido as never, puede: false });

    expect(resultados[0]).toMatchObject({
      error: { codigo: 'cliente_nuevo_sin_permiso', detalles: { nit: '576937K', accion: 'agregar_papel' } },
    });
  });

  it('un receptor sin NIT (CUI) pide escoger el cliente', async () => {
    consultas.clientes.clear();
    const fila = await agregar({ tipoDeIdentificacion: 'cui', nitReceptor: '2597850910101' });

    const { resultados } = await registrarFilas([fila.id.valor]);

    expect(resultados[0]).toMatchObject({ error: { codigo: 'borrador_de_dte_invalido' } });
  });
});
