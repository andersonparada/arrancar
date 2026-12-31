import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { bien } from './soporte/escenario-de-ligas.js';
import {
  prepararRecepciones,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const ORDENES = '/api/compras/ordenes';
const FACTURAS = '/api/compras/facturas';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;

const propietario = () => e.cuenta.propietario;

interface Cambios {
  linea?: Record<string, unknown>;
  cabecera?: Record<string, unknown>;
  parte?: Record<string, unknown>;
}

const facturaDeServicio = () => registrarDocumento(e, { lineas: [{ conceptoId: e.conceptoId, total: '500.00' }] });

async function ordenConLiga({ linea = {}, cabecera = {}, parte: datos = { cantidad: '1' } }: Cambios = {}) {
  const lineas = [
    {
      tipo: 'servicio',
      destinoDelCosto: 'gasto',
      conceptoId: e.conceptoId,
      descripcion: 'Flete',
      cantidad: '1',
      precioUnitario: '500',
      ...linea,
    },
  ];
  const creada = await bien(
    propietario().post(ORDENES, { proveedorId: e.proveedorId, fecha: HOY, lineas, ...cabecera }),
  );
  const orden = await bien(propietario().post(`${ORDENES}/${creada.id}/enviar`, { revision: 1 }));
  const factura = await facturaDeServicio();
  const parte = {
    ordenId: orden.id,
    lineaDeOrdenId: orden.lineas[0].id,
    lineaDeDocumentoId: factura.lineaIds[0]!,
    ...datos,
  };
  const cuerpo = { claveDeIdempotencia: crypto.randomUUID(), motivoDeLaDiferencia: 'El precio subió', partes: [parte] };
  const liga = await bien(propietario().post(`${FACTURAS}/${factura.documentoId}/ligas`, cuerpo));
  return { orden, factura, liga, cuerpo };
}

const cotejoDe = async (documentoId: string) =>
  (await propietario().get(`${FACTURAS}/${documentoId}/cotejo`)).cuerpo as Record<string, any>;

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesfacturaseguridad', ['compras', 'bancos', 'cuentas-por-pagar']);
});

describe('quien no ve la localidad o los precios', () => {
  let ajeno: ClienteApi;

  beforeAll(async () => {
    ajeno = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Revisora',
      apellidos: 'Delasfacturas',
      permisos: [
        'compras.ordenes.ver',
        'compras.ordenes.ver-precios',
        'compras.facturas.ver',
        'compras.facturas.ligar',
      ],
    });
  });

  it('ve que hay diferencias, sin montos ni número, y no la orden', async () => {
    const localidad = await crearLocalidadDePrueba(propietario(), 'OC-F');
    const cambios = { cabecera: { localidadId: localidad }, parte: { cantidad: '2', total: '500.00' } };
    const { orden, factura } = await ordenConLiga(cambios);
    const ruta = `${FACTURAS}/${factura.documentoId}/cotejo`;

    const completo = (await propietario().get(ruta)).cuerpo;
    const sinVer = (await ajeno.get(ruta)).cuerpo;

    expect(completo.diferencias[0]).toMatchObject({ clase: 'sin_recibir', monto: '500.00' });
    expect(sinVer).toEqual({
      estado: 'con_diferencias',
      motivos: [],
      diferencias: [{ clase: 'sin_recibir', monto: null, aceptada: false }],
    });
    expect((await ajeno.get(`${ORDENES}/${orden.id}/facturas`)).estado).toBe(404);
  });

  it('no desliga a medias una liga con una orden que no ve', async () => {
    const localidadId = await crearLocalidadDePrueba(propietario(), 'OC-D');
    const lineas = [
      {
        ...{ tipo: 'servicio', destinoDelCosto: 'gasto', conceptoId: e.conceptoId },
        ...{ descripcion: 'Flete', cantidad: '1', precioUnitario: '500' },
      },
    ];
    const enviar = async (cabecera: Record<string, unknown>) => {
      const cuerpo = { proveedorId: e.proveedorId, fecha: HOY, lineas, ...cabecera };
      const creada = await bien(propietario().post(ORDENES, cuerpo));
      return bien(propietario().post(`${ORDENES}/${creada.id}/enviar`, { revision: 1 }));
    };
    const ordenes = [await enviar({}), await enviar({ localidadId })];
    const factura = await facturaDeServicio();
    const partes = ordenes.map((orden) => ({
      ...{ ordenId: orden.id, lineaDeOrdenId: orden.lineas[0].id },
      ...{ lineaDeDocumentoId: factura.lineaIds[0]!, cantidad: '1' },
    }));
    const cuerpo = { claveDeIdempotencia: crypto.randomUUID(), motivoDeLaDiferencia: null, partes };
    const { ligaId } = await bien(propietario().post(`${FACTURAS}/${factura.documentoId}/ligas`, cuerpo));
    const anular = `${FACTURAS}/ligas/${ligaId}/anular`;

    const aMedias = await ajeno.post(anular, { motivo: 'Era otra' });
    const completa = await propietario().post(anular, { motivo: 'Era otra' });

    expect(aMedias.estado, JSON.stringify(aMedias.cuerpo)).toBe(422);
    expect(aMedias.cuerpo.error.mensaje).toContain('que usted no ve');
    expect(completa.estado).toBe(204);
  });

  it('sin ver precios no se liga', async () => {
    const sinPrecios = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Auxiliar',
      apellidos: 'Sinprecios',
      permisos: ['compras.ordenes.ver', 'compras.facturas.ligar'],
    });
    const factura = await facturaDeServicio();
    const vacio = { claveDeIdempotencia: crypto.randomUUID(), motivoDeLaDiferencia: null, partes: [] };

    const respuesta = await sinPrecios.post(`${FACTURAS}/${factura.documentoId}/ligas`, vacio);
    const sinOrden = (await propietario().get(`${FACTURAS}/${factura.documentoId}/cotejo`)).cuerpo;

    expect([400, 403]).toContain(respuesta.estado);
    expect(sinOrden.estado).toBe('sin_orden');
  });
});

describe('lo que no sale de su empresa ni de su módulo', () => {
  it('otra cuenta no ve ni toca las ligas', async () => {
    const { orden, factura, liga, cuerpo } = await ordenConLiga();
    const otra = await prepararRecepciones(entorno, 'ordenesfacturaajena', ['compras', 'bancos', 'cuentas-por-pagar']);
    const ajeno = otra.cuenta.propietario;

    const respuestas = [
      await ajeno.get(`${ORDENES}/${orden.id}/facturas`),
      await ajeno.get(`${FACTURAS}/${factura.documentoId}/cotejo`),
      await ajeno.post(`${FACTURAS}/${factura.documentoId}/ligas`, cuerpo),
      await ajeno.post(`${FACTURAS}/ligas/${liga.ligaId}/anular`, { motivo: 'Nada' }),
    ];

    expect(respuestas.map((r) => r.estado)).toEqual([404, 404, 404, 404]);
  });

  it('las funciones no entregan ni cambian nada sin empresa en la transacción', async () => {
    const { orden, factura } = await ordenConLiga();
    const lineas = `{${factura.lineaIds[0]}}`;
    const documentos = `{${factura.documentoId}}`;

    const sinEmpresa = await enTransaccionQueSeDeshace({ cuentaId: e.cuenta.cuentaId }, async (conexion) => {
      const uno = await conexion.query('select * from compras.ligado_de_lineas_de_compra($1)', [lineas]);
      const dos = await conexion.query('select * from compras.cifras_para_cotejar($1)', [documentos]);
      const tres = await conexion.query('select * from compras.recibido_directo_de_las_ordenes($1)', [`{${orden.id}}`]);
      const soltadas = await conexion.query('select compras.soltar_ligas_del_documento($1, $2) as n', [
        factura.documentoId,
        'x',
      ]);
      return [uno.rowCount, dos.rowCount, tres.rowCount, soltadas.rows[0].n];
    });

    expect(sinEmpresa).toEqual([0, 0, 0, 0]);
  });

  it('sin precio pactado no dice que coincide', async () => {
    const { factura } = await ordenConLiga({ linea: { precioUnitario: null, montoEstimado: '500' } });

    const cotejo = await cotejoDe(factura.documentoId);

    expect(cotejo.estado).not.toBe('coincide');
    expect(cotejo.motivos).toContain('sin_precio');
  });

  it('lo anulado con Órdenes de compra apagado no cuenta al volver a encenderlo', async () => {
    // Con órdenes sin terminar el módulo no se deja apagar: se dan por terminadas.
    e = await prepararRecepciones(entorno, 'ordenesfacturaapagada', ['compras', 'bancos', 'cuentas-por-pagar']);
    const { orden, factura } = await ordenConLiga();
    const { revision } = await bien(propietario().get(`${ORDENES}/${orden.id}`));
    await bien(propietario().post(`${ORDENES}/${orden.id}/cerrar`, { motivo: 'Ya llegó', revision }));
    const modulo = `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/compras`;

    await bien(entorno.soporte.delete(modulo));
    const anulada = await propietario().post(`${RUTA_DOCUMENTOS}/${factura.documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se anotó dos veces',
    });
    await bien(entorno.soporte.put(modulo));
    const despues = await bien(propietario().get(`${ORDENES}/${orden.id}/facturas`));
    const leida = await bien(propietario().get(`${ORDENES}/${orden.id}`));

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(despues).toEqual({ facturas: [], cotejo: null });
    expect(leida.lineas[0].facturada).toBe('0.0000');
  });
});
