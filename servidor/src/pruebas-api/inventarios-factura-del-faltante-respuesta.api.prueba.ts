/** Anotar la factura de un faltante marcado o indicar que no se factura (INV-SF H), con la base real. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  anularAjuste,
  aprobarAjuste,
  fijarVariable,
  prepararAjustes,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { cerrarMes, revisarMes } from './soporte/escenario-de-cierres.js';
import { crearArticulo, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

describe('«Facturado» y «No se factura»', () => {
  let a: EscenarioDeAjustesApi;
  const AUTORIZACION = '11111111-2222-3333-4444-555555555555';
  const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
  const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

  async function faltantes(causas: string[], articuloId = a.e.articuloId) {
    const registrado = await registrarAjuste(a.e.cuenta.propietario, {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-05',
      lineas: causas.map((causa) => ({ articuloId, cantidad: '-1', causa })),
    });
    const aprobado = await aprobarAjuste(a.aprobador, registrado.cuerpo.id);
    ok(aprobado);
    return { id: registrado.cuerpo.id as string, lineas: aprobado.cuerpo.lineas.map((l: any) => l.id) as string[] };
  }

  const facturar = (cliente: ClienteApi, ajusteId: string, datos: object) =>
    cliente.put(`${AJUSTES}/${ajusteId}/factura`, {
      serieFel: 'A',
      numeroFel: '123',
      autorizacionFel: AUTORIZACION,
      motivo: null,
      ...datos,
    });
  const sinFactura = (cliente: ClienteApi, ajusteId: string, lineas: string[]) =>
    cliente.put(`${AJUSTES}/${ajusteId}/sin-factura`, { lineas, motivo: 'No costó nada' });
  const estados = (respuesta: { cuerpo: any }) => respuesta.cuerpo.lineas.map((l: any) => l.factura.estado);

  beforeAll(async () => {
    a = await prepararAjustes(entorno, 'facturarespuesta');
  });

  it('una factura sirve para varias líneas, y cambiarla o vaciarla pide motivo', async () => {
    const ajuste = await faltantes(['sin_causa_exceptuada', 'robo_o_hurto']);
    const lineas = ajuste.lineas;

    const anotada = await facturar(a.aprobador, ajuste.id, { lineas });
    const repetida = await facturar(a.aprobador, ajuste.id, { lineas });
    const sinMotivo = await facturar(a.aprobador, ajuste.id, { lineas, numeroFel: '124' });
    const serieSola = await facturar(a.aprobador, ajuste.id, { lineas, numeroFel: '', autorizacionFel: '' });
    const vaciada = await facturar(a.aprobador, ajuste.id, {
      lineas,
      serieFel: null,
      numeroFel: null,
      autorizacionFel: null,
      motivo: 'Se anotó en otro ajuste',
    });

    ok(anotada);
    expect(estados(anotada)).toEqual(['anotada', 'anotada']);
    expect(anotada.cuerpo.lineas[0].factura.resueltaPorNombre).toContain('Aprueba');
    ok(repetida);
    expect([codigo(sinMotivo), codigo(serieSola)]).toEqual(['documento_invalido', 'documento_invalido']);
    expect(estados(vaciada)).toEqual(['pendiente', 'pendiente']);
    const [entradas] = await comoPropietario<{ total: string }>(
      `select count(*) as total from core.auditoria where registro_id = $1 and anterior->>'operacion' = 'factura'`,
      [ajuste.id],
    );
    expect(Number(entradas!.total)).toBe(2);
  });

  it('es todo o nada: una línea sin marca no deja guardar ninguna', async () => {
    const ajuste = await faltantes(['sin_causa_exceptuada', 'sin_causa_exceptuada']);
    const otro = await faltantes(['sin_causa_exceptuada']);

    const respuesta = await facturar(a.aprobador, ajuste.id, { lineas: [ajuste.lineas[0], otro.lineas[0]] });

    expect(respuesta.estado).toBe(404);
    expect(estados(await a.aprobador.get(`${AJUSTES}/${ajuste.id}`))).toEqual(['pendiente', 'pendiente']);
  });

  it('cada respuesta lleva su permiso', async () => {
    const ajuste = await faltantes(['sin_causa_exceptuada']);
    const usuario = (nombres: string, permiso: string) =>
      crearUsuarioConPermisos(entorno, a.e.cuenta, {
        nombres,
        apellidos: 'Factura',
        permisos: ['inventarios.ajustes.ver', 'inventarios.bodegas.ver-todas', permiso],
      });
    const soloFactura = await usuario('Beatriz', 'inventarios.ajustes.facturar');
    const soloAprueba = await usuario('Carlota', 'inventarios.ajustes.aprobar');
    const { lineas } = ajuste;

    expect((await sinFactura(soloFactura, ajuste.id, lineas)).estado).toBe(403);
    expect((await facturar(soloAprueba, ajuste.id, { lineas })).estado).toBe(403);
    ok(await facturar(soloFactura, ajuste.id, { lineas }));
  });

  it('«No se factura» exige en qué apoyarse, y el costo cero solo quien ve los costos', async () => {
    const conCosto = await faltantes(['sin_causa_exceptuada']);
    const donado = await crearArticulo(a.e.cuenta.propietario, a.e.referencias);
    const donacion = await entrada(a.e.cuenta.propietario, {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-02',
      causa: 'donacion_recibida',
      renglones: [{ articuloId: donado, cantidad: '5', costoTotal: '0.00' }],
    });
    expect(donacion.estado, JSON.stringify(donacion.cuerpo)).toBe(201);
    const gratis = await faltantes(['sin_causa_exceptuada'], donado);
    const sinVerCostos = await crearUsuarioConPermisos(entorno, a.e.cuenta, {
      nombres: 'Aprueba sin costos',
      apellidos: 'Factura',
      permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
    });

    expect(codigo(await sinFactura(a.aprobador, conCosto.id, conCosto.lineas))).toBe('sin_factura_no_admitida');
    expect(codigo(await sinFactura(sinVerCostos, gratis.id, gratis.lineas))).toBe('sin_factura_no_admitida');
    expect(codigo(await sinFactura(a.e.cuenta.propietario, gratis.id, gratis.lineas))).toBe('sin_factura_de_lo_propio');
    const respondida = await sinFactura(a.aprobador, gratis.id, gratis.lineas);
    ok(respondida);
    expect(respondida.cuerpo.lineas[0].factura).toMatchObject({ estado: 'no_se_factura', porque: 'sin_costo' });
    const vista = await sinVerCostos.get(`${AJUSTES}/${gratis.id}`);
    expect(vista.cuerpo.lineas[0].factura.porque).toBeNull();

    await fijarVariable(entorno, a.e, { clave: 'inventarios.ajustes.aprobar_lo_propio', valor: true });
    ok(await sinFactura(a.e.cuenta.propietario, gratis.id, gratis.lineas));
  });

  it('el cierre, el reporte y los avisos al anular y al corregir dicen lo mismo', async () => {
    const ajuste = await faltantes(['sin_causa_exceptuada', 'sin_causa_exceptuada']);
    const [facturada] = ajuste.lineas;
    ok(await facturar(a.aprobador, ajuste.id, { lineas: [facturada] }));
    const leer = async () => (await a.e.cuenta.propietario.get(`${AJUSTES}/${ajuste.id}`)).cuerpo;
    const numero = (await leer()).numero as number;
    const hallazgo = async () => {
      const revision = await revisarMes(a.e.cuenta.propietario, '2026-03-01');
      ok(revision);
      return revision.cuerpo.hallazgos.find((h: any) => h.codigo === 'faltantes_por_facturar');
    };
    const reporte = async () => {
      const respuesta = await a.e.cuenta.propietario.get(
        '/api/inventarios/reportes/ajustes-y-faltantes?desde=2026-03-01&hasta=2026-03-31',
      );
      return respuesta.cuerpo.filas.filter((f: any) => !f.esTotal && f.celdas.ajuste === numero);
    };

    expect(await hallazgo()).toMatchObject({ nivel: 'aviso' });
    expect((await hallazgo()).detalle).toContain(`Ajuste n.º ${numero}`);
    expect((await reporte()).map((f: any) => [f.celdas.fel, f.celdas.facturaNumero])).toEqual([
      ['Anotada', 'A-123'],
      ['Pendiente', ''],
    ]);

    const anulable = await faltantes(['sin_causa_exceptuada', 'sin_causa_exceptuada']);
    ok(await facturar(a.aprobador, anulable.id, { lineas: [anulable.lineas[0]] }));
    const anulado = await anularAjuste(a.aprobador, anulable.id);
    ok(anulado);
    expect(anulado.cuerpo.avisos.join(' ')).toContain('tenía anotada la factura A-123');
    expect(estados(anulado)).toEqual(['anotada', 'no_aplica']);

    const [fila] = await comoPropietario<{ movimiento: string }>(
      'select movimiento_id as movimiento from inventarios.lineas_de_ajuste where id = $1',
      [facturada],
    );
    const cierre = await cerrarMes(a.e.cuenta.propietario, '2026-03-01');
    ok(cierre);
    const error = await registrarAjuste(a.e.cuenta.propietario, {
      bodegaId: a.e.bodegaId,
      fecha: '2026-04-06',
      lineas: [
        {
          articuloId: a.e.articuloId,
          cantidad: '1',
          causa: 'error_de_registro',
          movimientoDeOrigenId: fila!.movimiento,
        },
      ],
    });
    expect(error.estado, JSON.stringify(error.cuerpo)).toBe(201);
    const aprobado = await aprobarAjuste(a.aprobador, error.cuerpo.id);
    ok(aprobado);
    expect(aprobado.cuerpo.avisos.join(' ')).toContain('ya tenía anotada la factura A-123');
  });
});
