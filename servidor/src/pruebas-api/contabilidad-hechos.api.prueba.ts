import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  ORIGEN_DE_DOCUMENTOS,
  prepararEscenarioDeHechos,
  RUTA_DE_HECHOS,
  RUTA_DE_PARTIDAS,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const EMISION = haceDias(3);
let escenario: EscenarioDeHechos;
let documentos: DocumentosPorPagarDePrueba;

const propietario = () => escenario.cuenta.propietario;
const partidasDe = async (documentoId: string) =>
  (await propietario().get(`${RUTA_DE_PARTIDAS}?origenModulo=${ORIGEN_DE_DOCUMENTOS}&origenDocumentoId=${documentoId}`))
    .cuerpo.elementos;
const eventosDe = async (nombre: string, documentoId: string) =>
  (
    await consultar<{ version: number }>(
      `select version from core.registro_de_eventos where nombre = $1 and datos->>'documentoId' = $2`,
      [nombre, documentoId],
    )
  ).map((fila) => fila.version);
const hechosDe = async (estado: string) => (await propietario().get(`${RUTA_DE_HECHOS}?estado=${estado}`)).cuerpo;
const enlazar = (rol: string, cuentaId: string) =>
  propietario().put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId });

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'hechosapi');
  documentos = new DocumentosPorPagarDePrueba(escenario, EMISION);
});

describe('contabilizar lo que registra Libro de compras, de punta a punta', () => {
  it('registrar una factura deja su partida automática cuadrada y su hecho contabilizado', async () => {
    const id = await documentos.registrar();

    const [partida] = await partidasDe(id);
    const ficha = (await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo;

    expect(ficha).toMatchObject({ tipo: 'automatica', estado: 'contabilizada', total: '1120.00', fecha: EMISION });
    expect(
      ficha.lineas.map((l: { cuentaCodigo: string; debe: string; haber: string }) => [l.cuentaCodigo, l.debe, l.haber]),
    ).toEqual([
      ['2.1', '1000.00', '0.00'],
      ['1.2', '120.00', '0.00'],
      ['1.1', '0.00', '1120.00'],
    ]);
    expect(ficha.lineas[2].terceroId).toBe(escenario.terceroId);
    expect(await eventosDe('libro-de-compras.documento_registrado', id)).toEqual([3]);
    const hechos = await hechosDe('contabilizado');
    expect(hechos.elementos.map((h: { nombre: string }) => h.nombre)).toContain(
      'libro-de-compras.documento_registrado',
    );
  });

  it('eliminar la factura anula su partida y deja la auditoría', async () => {
    const id = await documentos.registrar();
    const [creada] = await partidasDe(id);

    const eliminada = await propietario().delete(`${RUTA_DOCUMENTOS}/${id}`);

    expect(eliminada.estado).toBe(200);
    expect((await propietario().get(`${RUTA_DE_PARTIDAS}/${creada.id}`)).cuerpo.estado).toBe('anulada');
    const auditoria = await consultar<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'contabilidad.partidas' and registro_id = $1`,
      [creada.id],
    );
    expect(auditoria.map((fila) => fila.accion)).toContain('anular');
  });

  it('anular la factura con el mes abierto cancela su partida', async () => {
    const id = await documentos.registrar();
    const [creada] = await partidasDe(id);

    const anulada = await propietario().post(`${RUTA_DOCUMENTOS}/${id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se registró por error',
    });

    expect(anulada.estado).toBe(200);
    expect((await propietario().get(`${RUTA_DE_PARTIDAS}/${creada.id}`)).cuerpo.estado).toBe('anulada');
  });

  it('con el mes cerrado, eliminar el documento se rechaza de entrada y no se deshace nada', async () => {
    const id = await documentos.registrar();
    const [creada] = await partidasDe(id);
    await consultar(
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where empresa_id = $1 and ejercicio = $2 and mes = $3`,
      [escenario.cuenta.empresaId, Number(creada.ejercicio), Number(creada.mes)],
    );

    const intento = await propietario().delete(`${RUTA_DOCUMENTOS}/${id}`);

    expect(intento.cuerpo.error.codigo).toBe('documento_contabilizado_en_periodo_cerrado');
    expect((await consultar('select 1 from libro_de_compras.documentos where id = $1', [id])).length).toBe(1);
    expect(await eventosDe('libro-de-compras.documento_eliminado', id)).toEqual([]);
    expect((await propietario().get(`${RUTA_DE_PARTIDAS}/${creada.id}`)).cuerpo.estado).toBe('contabilizada');
    await consultar(
      `update contabilidad.periodos set estado = 'abierto', cerrado_en = null where empresa_id = $1 and ejercicio = $2 and mes = $3`,
      [escenario.cuenta.empresaId, Number(creada.ejercicio), Number(creada.mes)],
    );
  });
});

describe('cuando falta un enlace', () => {
  it('el documento se registra, el hecho queda con error y se reprocesa al enlazar', async () => {
    const [enlaceDelIva] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [escenario.cuenta.empresaId],
    );
    const cuentaDelIva = escenario.cuentas.iva;
    expect((await propietario().delete(`/api/contabilidad/enlaces/${enlaceDelIva!.id}`)).estado).toBe(204);

    const id = await documentos.registrar();

    expect(await partidasDe(id)).toHaveLength(0);
    const conError = (await hechosDe('con_error')).elementos.find(
      (hecho: { eventoId: string; errorCodigo: string }) => hecho.errorCodigo === 'falta_enlace',
    );
    expect(conError).toMatchObject({ nombre: 'libro-de-compras.documento_registrado', intentos: 1 });
    expect(conError.errorDetalle).toMatch(/al rol «IVA[^»]*»\. Elíjala en «Enlaces contables»/);

    await enlazar('iva_credito_fiscal', cuentaDelIva);
    const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(reproceso.cuerpo).toMatchObject({ contabilizados: 1, conError: 0 });
    expect(await partidasDe(id)).toHaveLength(1);
    const hecho = (await hechosDe('contabilizado')).elementos.find(
      (h: { eventoId: string }) => h.eventoId === conError.eventoId,
    );
    expect(hecho).toMatchObject({ intentos: 2, errorCodigo: null });
  });

  it('al revisar un mes, lo de meses posteriores no cuenta como error suyo, pero se dice', async () => {
    const [enlaceDelIva] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [escenario.cuenta.empresaId],
    );
    expect((await propietario().delete(`/api/contabilidad/enlaces/${enlaceDelIva!.id}`)).estado).toBe(204);
    await documentos.registrar();
    const reprocesoDe = async (fecha: string) =>
      (await revisar(propietario(), Number(fecha.slice(5, 7)), Number(fecha.slice(0, 4)))).reproceso;

    expect(await reprocesoDe(EMISION)).toMatchObject({ conError: 1, conErrorPosteriores: 0 });
    const mesAnterior = haceDias(Number(EMISION.slice(8)), EMISION);
    expect(await reprocesoDe(mesAnterior)).toMatchObject({ conError: 0, conErrorPosteriores: 1 });

    await enlazar('iva_credito_fiscal', escenario.cuentas.iva);
    await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    expect((await hechosDe('con_error')).elementos).toHaveLength(0);
  });
});

describe('el motivo de un enlace que falta por concepto', () => {
  it('nombra el concepto como lo llama el módulo dueño, sin identificadores', async () => {
    const [enlace] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'gasto_por_concepto' and llave = $2`,
      [escenario.cuenta.empresaId, escenario.conceptoId],
    );
    expect((await propietario().delete(`/api/contabilidad/enlaces/${enlace!.id}`)).estado).toBe(204);
    const llaves = (await propietario().get('/api/contabilidad/enlaces/llaves/gasto_por_concepto')).cuerpo;
    const concepto = llaves.find((llave: { llave: string }) => llave.llave === escenario.conceptoId);

    await documentos.registrar();

    const [hecho] = (await hechosDe('con_error')).elementos;
    expect(hecho.errorDetalle).toContain(`para «${concepto.nombre}»`);
    expect(hecho.errorDetalle).not.toContain(escenario.conceptoId);

    await propietario().put('/api/contabilidad/enlaces/gasto_por_concepto', {
      llave: escenario.conceptoId,
      cuentaId: escenario.cuentas.gasto,
    });
    const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    expect(reproceso.cuerpo).toMatchObject({ contabilizados: 1, conError: 0 });
  });
});

describe('dos reprocesos a la vez', () => {
  it('contabilizan el hecho una sola vez', async () => {
    const [enlaceDelIva] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [escenario.cuenta.empresaId],
    );
    await propietario().delete(`/api/contabilidad/enlaces/${enlaceDelIva!.id}`);
    const id = await documentos.registrar();
    await enlazar('iva_credito_fiscal', escenario.cuentas.iva);

    await Promise.all([1, 2, 3].map(() => propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {})));

    expect(await partidasDe(id)).toHaveLength(1);
  });
});

describe('permisos y aislamiento', () => {
  it('ver y reprocesar piden su permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Hechos',
      permisos: ['contabilidad.hechos.ver'],
    });

    expect((await lector.get(RUTA_DE_HECHOS)).estado).toBe(200);
    expect((await lector.post(`${RUTA_DE_HECHOS}/reprocesar`, {})).estado).toBe(403);
  });

  it('otra empresa no ve los hechos', async () => {
    const ajena = await prepararEscenarioDeHechos(entorno, 'hechosajena');

    const lista = await ajena.cuenta.propietario.get(RUTA_DE_HECHOS);

    expect(lista.cuerpo.total).toBe(0);
  });
});
