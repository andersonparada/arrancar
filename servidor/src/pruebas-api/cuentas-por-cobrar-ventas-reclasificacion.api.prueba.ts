/**
 * Anular con «no volvió» por merma o salida especial (VCJ-4j): la salida por venta se reemplaza, en la misma
 * transacción, por un ajuste aprobado o una salida especial, y ninguna venta anulada conserva costo de ventas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  anular,
  anuladasConSalidaVigente,
  articuloALaVenta,
  darPermiso,
  estados,
  existenciaDe,
  prepararDescarga,
  quitarPermiso,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, anularAjuste, fijarRegimenDeIva } from './soporte/escenario-de-ajustes.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { entrada } from './soporte/escenario-de-kardex.js';

const APROBAR = 'inventarios.ajustes.aprobar';
const ESPECIAL = 'inventarios.salidas-especiales.crear';
const MERMA = { volvio: false, causa: 'merma' };
const DONACION = { volvio: false, causa: 'salida_especial', causaConcreta: 'donacion', soporte: 'Acta 1' };

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
const eventos: { nombre: string; datos: object }[] = [];

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Reclasifica');
  for (const nombre of ['inventarios.ajuste_aprobado', 'inventarios.salida_especial'] as const) {
    busEventos.suscribir(nombre, (datos) => void eventos.push({ nombre, datos }));
  }
});

const documentosDe = (ventaId: string) =>
  comoPropietario<{ clase: string; estado: string; requiere_factura: boolean; fecha: string }>(
    `select clase, estado, requiere_factura, fecha::text from inventarios.documentos
      where documento_de_origen_id = $1 and clase <> 'salida_por_venta' order by creado_en, clase`,
    [ventaId],
  );

/** Una venta de dos unidades de un artículo con diez en la bodega. */
async function ventaConMercaderia(lineas = 1) {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  const venta = (await vender(e, Array<string>(lineas).fill(productoId))).cuerpo;
  return { articuloId, venta };
}

describe('merma', () => {
  it('sin el permiso de aprobar de quien autoriza se rechaza todo y la venta sigue vigente', async () => {
    const { articuloId, venta } = await ventaConMercaderia();

    const rechazada = await anular(e, venta, { mercaderia: MERMA });

    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'falta_permiso_para_reclasificar',
      detalles: { permiso: APROBAR },
    });
    const [fila] = await comoPropietario<{ estado: string }>(
      'select estado from cuentas_por_cobrar.ventas where id = $1',
      [venta.id],
    );
    expect(fila!.estado).toBe('vigente');
    expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'vigente' })]);
    expect(await existenciaDe(articuloId)).toBe(8);
    await darPermiso(e, e.encargadoId, APROBAR);
  });

  it('reemplaza la salida por un ajuste ya aprobado por quien autoriza, sin mover la existencia', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    eventos.length = 0;

    const anulada = await anular(e, venta, { mercaderia: MERMA });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existenciaDe(articuloId)).toBe(8);
    expect(estados(anulada.cuerpo)).toEqual(['revertida']);
    expect(anulada.cuerpo).toMatchObject({
      destinoDeLaMercaderia: 'merma',
      causaDelDestino: 'sin_causa_exceptuada',
      documentosDeInventario: [{ clase: 'ajuste', estado: 'vigente', requiereFactura: true }],
    });
    expect(anulada.cuerpo.avisos.join(' ')).toContain('art. 3, num. 7');
    expect(JSON.stringify(anulada.cuerpo)).not.toContain('costo');
    expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
    expect(await anuladasConSalidaVigente(e.cuenta.empresaId)).toEqual([]);
    const ajusteId = anulada.cuerpo.documentosDeInventario[0].ajusteId as string;
    const ajuste = await e.cuenta.propietario.get(`${AJUSTES}/${ajusteId}`);
    expect(ajuste.cuerpo).toMatchObject({ origen: 'venta_anulada', estado: 'aprobado', autoaprobada: false });
    expect(ajuste.cuerpo.aprobadoPorNombre).toContain('Elena');
    expect(eventos.map((evento) => evento.nombre)).toEqual(['inventarios.ajuste_aprobado']);
    expect(eventos[0]!.datos).not.toHaveProperty('moduloDeOrigen');
    const rastro = await comoPropietario<{ recurso: string; accion: string }>(
      `select recurso, accion from core.auditoria where registro_id = $1 and recurso = 'inventarios.ajustes'`,
      [ajusteId],
    );
    expect(rastro).toEqual([{ recurso: 'inventarios.ajustes', accion: 'autorizar' }]);
  });

  it('el ajuste no se anula desde Inventarios (J-P1) y el reporte dice de dónde vino', async () => {
    const { venta } = await ventaConMercaderia();
    const anulada = await anular(e, venta, { mercaderia: MERMA });
    const { ajusteId } = anulada.cuerpo.documentosDeInventario[0];

    const respuesta = await anularAjuste(e.cuenta.propietario, ajusteId);
    const reporte = await e.cuenta.propietario.get(
      `/api/inventarios/reportes/ajustes-y-faltantes?desde=${HOY}&hasta=${HOY}`,
    );

    expect(respuesta.cuerpo.error.codigo).toBe('documento_de_otro_modulo');
    expect(JSON.stringify(reporte.cuerpo)).toContain('Por venta anulada');
  });

  it('repetir la orden responde lo mismo sin duplicar, y pedir otra cosa se rechaza', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    const anulada = await anular(e, venta, { mercaderia: MERMA });
    // La orden corre con lo que ve quien anula (la seguridad por bodega).
    const operador: Operador = {
      usuarioId: e.vendedorId,
      cuentaId: e.cuenta.cuentaId,
      empresaId: e.cuenta.empresaId,
      esSuperacceso: false,
    };
    const orden = (causa: 'sin_causa_exceptuada' | 'robo_o_hurto') =>
      mediador.enviar(operador, 'inventarios.reclasificar_salida_por_venta', {
        modulo: P,
        origenes: [venta.id],
        fecha: HOY,
        motivo: 'Otra vez',
        referencia: 'Venta repetida',
        autorizadoPor: e.encargadoId,
        hecho: { tipo: 'merma', causa, soporteNumero: null, soporteArchivoId: null },
      });

    const repetida = await orden('sin_causa_exceptuada');

    expect(repetida.documentos[0]!.documentoId).toBe(anulada.cuerpo.documentosDeInventario[0].documentoId);
    expect(await documentosDe(venta.id)).toHaveLength(1);
    expect(await existenciaDe(articuloId)).toBe(8);
    await expect(orden('robo_o_hurto')).rejects.toMatchObject({ codigo: 'salida_ya_reclasificada' });
  });
});

describe('salida especial', () => {
  it('pide el permiso de registrarla a quien anula o a quien autoriza', async () => {
    const primera = await ventaConMercaderia();

    const nadie = await anular(e, primera.venta, { mercaderia: DONACION });
    await darPermiso(e, e.vendedorId, ESPECIAL);
    const quienAnula = await anular(e, primera.venta, { mercaderia: DONACION });
    await quitarPermiso(e, e.vendedorId, ESPECIAL);
    await darPermiso(e, e.encargadoId, ESPECIAL);
    const segunda = await ventaConMercaderia();
    eventos.length = 0;
    const quienAutoriza = await anular(e, segunda.venta, { mercaderia: DONACION });

    expect(nadie.cuerpo.error).toMatchObject({ detalles: { permiso: ESPECIAL } });
    expect(quienAnula.estado, JSON.stringify(quienAnula.cuerpo)).toBe(200);
    expect(quienAutoriza.cuerpo).toMatchObject({
      destinoDeLaMercaderia: 'salida_especial',
      causaDelDestino: 'donacion',
      documentosDeInventario: [{ clase: 'salida_especial', ajusteId: null, requiereFactura: true }],
    });
    expect(quienAutoriza.cuerpo.avisos.join(' ')).toContain('art. 3, num. 9');
    expect(await existenciaDe(segunda.articuloId)).toBe(8);
    expect(eventos.map((evento) => evento.nombre)).toEqual(['inventarios.salida_especial']);
    expect(eventos[0]!.datos).not.toHaveProperty('moduloDeOrigen');
  });

  it('sin soporte escrito no se anula', async () => {
    const { venta } = await ventaConMercaderia();

    const respuesta = await anular(e, venta, { mercaderia: { ...DONACION, soporte: ' ' } });

    expect(respuesta.cuerpo.error.codigo).toBe('falta_el_soporte');
  });
});

describe('lo que nunca salió y lo que falla cerrado', () => {
  it('lo pendiente pasa a «no aplica» sin orden ni permisos de Inventarios', async () => {
    const { productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;
    await quitarPermiso(e, e.encargadoId, ESPECIAL);

    const anulada = await anular(e, venta, { mercaderia: { ...DONACION, soporte: undefined } });
    await darPermiso(e, e.encargadoId, ESPECIAL);

    expect(anulada.cuerpo).toMatchObject({ destinoDeLaMercaderia: 'salida_especial', documentosDeInventario: [] });
    expect(estados(anulada.cuerpo)).toEqual(['no_aplica']);
    expect(anulada.cuerpo.avisos.join(' ')).toContain('puede requerir factura');
  });

  it('con Inventarios desactivado no se anula', async () => {
    const { venta } = await ventaConMercaderia();
    const modulo = `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/inventarios`;
    expect((await entorno.soporte.delete(modulo)).estado).toBeLessThan(300);

    const anulada = await anular(e, venta, { mercaderia: MERMA });
    expect((await entorno.soporte.put(modulo, {})).estado).toBeLessThan(300);

    expect(anulada.cuerpo.error.codigo).toBe('requiere_inventarios');
    expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'vigente' })]);
  });
});

describe('con el mes de la venta ya cerrado y sin débito fiscal', () => {
  it('entra la devolución de hoy y sale el ajuste de hoy, sin pasar por negativo', async () => {
    const mesAnterior = primerDiaDelMes(-1);
    const { articuloId, productoId } = await articuloALaVenta(e, 0);
    const compra = await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: mesAnterior,
      renglones: [{ articuloId, cantidad: '2', costoTotal: '4.00' }],
    });
    expect(compra.estado).toBe(201);
    const venta = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId, cantidad: '2' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
        fecha: mesAnterior,
        motivoDeRetrofecha: 'Se anotó en papel',
      }),
    );
    expect(estados(venta.cuerpo)).toEqual(['hecha']);
    expect((await cerrarMes(e.cuenta.propietario, mesAnterior)).estado).toBeLessThan(300);
    await fijarRegimenDeIva(e, 'pequeno_contribuyente');

    const anulada = await anular(e, venta.cuerpo, { mercaderia: MERMA, quien: e.cuenta.propietario });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existenciaDe(articuloId)).toBe(0);
    expect(await documentosDe(venta.cuerpo.id)).toEqual(
      expect.arrayContaining([
        { clase: 'devolucion_de_venta', estado: 'vigente', requiere_factura: false, fecha: HOY },
        { clase: 'ajuste', estado: 'vigente', requiere_factura: false, fecha: HOY },
      ]),
    );
    expect(await anuladasConSalidaVigente(e.cuenta.empresaId)).toEqual([]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});
