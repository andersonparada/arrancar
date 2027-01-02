/** VISTA-96-C: «Registrar su factura» de lo vendido sin concepto de ingreso, contra PostgreSQL real. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearProducto, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import {
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import { anularFactura, conceptoDelMaiz, unQuintal } from './ventas-ligadas.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let oficina: ClienteApi;
const conceptos = {} as Record<'maiz' | 'sacos' | 'fletes', string>;
let iva: { pendiente: string; debito: string };

const crearConcepto = async (nombre: string, tipo: string) =>
  (await e.cuenta.propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', { nombre, tipo, activo: true })).cuerpo
    .id as string;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'sinconcepto', ['contabilidad']);
  conceptos.maiz = await conceptoDelMaiz(e);
  conceptos.sacos = await crearConcepto('Venta de sacos', 'bien');
  conceptos.fletes = await crearConcepto('Fletes', 'servicio');
  oficina = await comoOficina();
  const cuentas = await iniciarContabilidadDeVentas(e.cuenta, [
    ['ingresos_por_ventas', null],
    ['caja_de_ventas', null],
    ['iva_pendiente_de_documentar', null],
    ['iva_debito_fiscal', null],
  ]);
  const deSacos = await crearCuentaDeDetalle(e.cuenta.propietario, {
    ...{ codigo: '6.9', nombre: 'Ventas de sacos', resultados: true, naturaleza: 'acreedora' },
  });
  expect(cuentas.ingresos_por_ventas).not.toBe(deSacos);
  iva = { pendiente: cuentas.iva_pendiente_de_documentar, debito: cuentas.iva_debito_fiscal };
  await e.cuenta.propietario.put('/api/contabilidad/enlaces/ingresos_por_ventas', {
    llave: conceptos.sacos,
    cuentaId: deSacos,
  });
});

/**
 * Sofía, que ya ve su caja, con los permisos de Oficina y ninguno del Libro. Va por la base porque otro inicio de sesión
 * pasa el límite de diez por minuto del archivo.
 */
async function comoOficina(): Promise<ClienteApi> {
  const { id } = (await e.sinTranscribir.get('/api/sesion')).cuerpo.usuario;
  for (const permiso of ['regularizaciones.crear', 'ventas.ver']) {
    await comoPropietario(
      `insert into core.rol_permisos (rol_id, permiso)
       select rol_id, $2 from core.usuario_roles where usuario_id = $1`,
      [id, `${P}.${permiso}`],
    );
  }
  return e.sinTranscribir;
}

/** Una venta de un producto que al venderse no tenía concepto de ingreso. */
async function ventaSinConcepto() {
  const productoId = await crearProducto(e as unknown as EscenarioConDescarga, {
    ...{ articuloId: e.articuloId, descarga: 'existencia', precio: '112.00', conceptoDeIngresoId: null },
  });
  const venta = await unQuintal(e, { lineas: [{ productoId, cantidad: '1' }] });
  await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  return { ventaId: venta.id as string, productoId };
}

const ponerAlProducto = (productoId: string, conceptoId: string) =>
  comoPropietario('update cuentas_por_cobrar.productos set concepto_de_ingreso_id = $2 where id = $1', [
    productoId,
    conceptoId,
  ]);

const lineasContables = () =>
  comoPropietario<{ id: string; cuenta: string; debe: string; haber: string }>(
    `select l.id, l.cuenta_id as cuenta, l.debe::text as debe, l.haber::text as haber
     from contabilidad.lineas_de_partida l
     join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
     where p.empresa_id = $1 and p.estado = 'contabilizada' order by l.debe desc`,
    [e.cuenta.empresaId],
  );

const ruta = (ventaId: string, final: string) => `/api/${P}/ventas/${ventaId}/${final}`;

const porElegir = async (ventaId: string) =>
  (await oficina.get(ruta(ventaId, 'conceptos-de-la-factura'))).cuerpo.productos;

let numero = 0;
const registrar = (ventaId: string, elegidos: { productoId: string; conceptoDeIngresoId: string }[] = []) => {
  numero += 1;
  return oficina.post(ruta(ventaId, 'registrar-factura'), {
    ...{ tipoDte: 'FACT', serie: 'SC', numero: String(numero), autorizacion: randomUUID(), fechaDeEmision: HOY },
    conceptos: elegidos,
  });
};

const enElLibro = (ventaId: string) =>
  comoPropietario<{ documento_id: string; concepto: string; tipo: string }>(
    `select r.documento_de_libro_id as documento_id, l.concepto_de_ingreso_id as concepto, l.tipo
     from cuentas_por_cobrar.regularizacion_ventas rv
     join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
     join libro_de_ventas.lineas_de_documento l on l.documento_id = r.documento_de_libro_id
     where rv.venta_id = $1 and rv.vigente`,
    [ventaId],
  );

describe('«Registrar su factura» de lo vendido sin concepto de ingreso', () => {
  it('Oficina, sin permisos del Libro, lo elige: se pide, se valida y queda solo en la factura', async () => {
    const { ventaId, productoId } = await ventaSinConcepto();
    const pedido = await porElegir(ventaId);
    const sin = await registrar(ventaId);
    const deOtroTipo = await registrar(ventaId, [{ productoId, conceptoDeIngresoId: conceptos.fletes }]);

    const con = await registrar(ventaId, [{ productoId, conceptoDeIngresoId: conceptos.maiz }]);

    expect(pedido).toMatchObject([{ productoId, tipo: 'bien', propuestoId: null }]);
    expect(pedido[0].conceptos.map(({ id }: { id: string }) => id)).not.toContain(conceptos.fletes);
    expect(sin.cuerpo.error).toMatchObject({ detalles: [{ campo: `concepto.${productoId}` }] });
    expect(sin.cuerpo.error.mensaje).toContain('Diga el concepto de ingreso de');
    expect(deOtroTipo.cuerpo.error.mensaje).toContain('Ese concepto ya no se puede usar');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    expect(await enElLibro(ventaId)).toMatchObject([{ concepto: conceptos.maiz, tipo: 'bien' }]);
    const [queda] = await comoPropietario<{ linea: string | null; producto: string | null }>(
      `select l.concepto_de_ingreso_id as linea, p.concepto_de_ingreso_id as producto
       from cuentas_por_cobrar.lineas_de_venta l join cuentas_por_cobrar.productos p on p.id = l.producto_id
       where l.venta_id = $1`,
      [ventaId],
    );
    expect(queda).toEqual({ linea: null, producto: null });
  });

  it('propone el que el producto tiene hoy solo si es del mismo tipo que lo vendido, y avisa de la otra cuenta', async () => {
    const { ventaId, productoId } = await ventaSinConcepto();
    await ponerAlProducto(productoId, conceptos.fletes);
    const deServicio = await porElegir(ventaId);
    await ponerAlProducto(productoId, conceptos.maiz);

    const deBien = await porElegir(ventaId);

    expect(deServicio).toMatchObject([{ propuestoId: null, esElDeHoy: false }]);
    expect(deBien).toMatchObject([{ propuestoId: conceptos.maiz, esElDeHoy: true }]);
    expect(deBien[0].conceptos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: conceptos.sacos, otraCuenta: true }),
        expect.objectContaining({ id: conceptos.maiz, otraCuenta: false }),
      ]),
    );
  });

  it('con un concepto de otra cuenta la partida solo pasa el IVA pendiente a débito: no hay ingreso nuevo', async () => {
    const { ventaId, productoId } = await ventaSinConcepto();
    const antes = new Set((await lineasContables()).map(({ id }) => id));

    const con = await registrar(ventaId, [{ productoId, conceptoDeIngresoId: conceptos.sacos }]);
    await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    const nuevas = (await lineasContables()).filter(({ id }) => !antes.has(id));
    expect(nuevas.map(({ cuenta, debe, haber }) => [cuenta, debe, haber])).toEqual([
      [iva.pendiente, '12.00', '0.00'],
      [iva.debito, '0.00', '12.00'],
    ]);
  });

  it('avisa al abrir del concepto con que se vendió y hoy está inactivo', async () => {
    const venta = await unQuintal(e);
    const inactivar = (activo: boolean) =>
      comoPropietario('update libro_de_ventas.conceptos_de_ingreso set activo = $2 where id = $1', [
        conceptos.maiz,
        activo,
      ]);
    await inactivar(false);

    const abierta = await oficina.get(ruta(venta.id, 'conceptos-de-la-factura'));
    await inactivar(true);

    expect(abierta.cuerpo).toMatchObject({
      productos: [],
      inactivos: [{ conceptoId: conceptos.maiz, nombre: 'Venta de granos' }],
    });
    expect(abierta.cuerpo.inactivos[0].productos).toHaveLength(1);
  });

  it('al anular y volver a ligar propone el de la factura anterior', async () => {
    const { ventaId, productoId } = await ventaSinConcepto();
    await registrar(ventaId, [{ productoId, conceptoDeIngresoId: conceptos.sacos }]);
    const [ligada] = await enElLibro(ventaId);
    const anulada = await anularFactura(e, ligada!.documento_id);
    await ponerAlProducto(productoId, conceptos.maiz);

    const pedido = await porElegir(ventaId);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    expect(pedido).toMatchObject([{ propuestoId: conceptos.sacos, esElDeHoy: false }]);
  });

  it('la «Venta con factura» de una factura ya registrada lo dice, antes que pedir el concepto', async () => {
    const { ventaId, productoId } = await ventaSinConcepto();
    const autorizacion = randomUUID();
    const hecha = await oficina.post(ruta(ventaId, 'registrar-factura'), {
      ...{ tipoDte: 'FACT', serie: 'SC', numero: '950', autorizacion, fechaDeEmision: HOY },
      conceptos: [{ productoId, conceptoDeIngresoId: conceptos.maiz }],
    });
    const pedir = (otra: string) =>
      e.vendedor.post(REGISTRAR_CON_FACTURA, {
        ...conFactura(e, { autorizacion: otra, total: '112.00' }),
        lineas: [{ productoId, cantidad: '1', precioUnitario: '112.00' }],
        esOtraVenta: true,
      });

    const repetida = await pedir(autorizacion);
    const nueva = await pedir(randomUUID());

    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    expect(repetida.cuerpo.error, JSON.stringify(repetida.cuerpo)).toMatchObject({
      codigo: 'documento_repetido',
      mensaje: 'Ese documento ya está registrado en esta empresa.',
      detalles: { documentoId: expect.any(String) },
    });
    expect(nueva.cuerpo.error.mensaje).toContain('pida al dueño que lo haga');
  });

  it('una venta que ya decía su concepto no pide nada', async () => {
    const venta = await unQuintal(e);

    expect(await porElegir(venta.id)).toEqual([]);
  });
});
