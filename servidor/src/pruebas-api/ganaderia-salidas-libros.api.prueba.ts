import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  configurarEmpresa,
  documentoDePrueba,
  nitValido,
  instalarDestinoFalso,
  RUTA_DOCUMENTOS,
  registrarProveedor,
} from './soporte/escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  documentoDeVentaDePrueba,
  registrarCliente,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const VENTAS = '/api/ganaderia/ventas';
const COMPRAS = '/api/ganaderia/compras';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let clienteId: string;
let proveedorId: string;
let conceptoDeIngresoId: string;
let conceptoDeGastoId: string;
let contable: ClienteApi;
let contador = 0;

const nuevoAnimal = async (): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `LB${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const ventaDeGanado = async (): Promise<string> => {
  const hecha = await cuenta.propietario.post(VENTAS, {
    fecha: '2026-03-01',
    animalIds: [await nuevoAnimal()],
    cliente: 'Coyote Pérez',
  });
  expect(hecha.estado).toBe(201);
  return hecha.cuerpo.venta.id as string;
};

/** Una factura FEL registrada directo en el libro: no va a ninguna cartera (`destino` nulo). */
const facturaDeVenta = async (): Promise<{ id: string; autorizacionFel: string }> => {
  const autorizacionFel = crypto.randomUUID();
  const escenario = { clienteId, conceptoId: conceptoDeIngresoId } as EscenarioDeVentas;
  const cuerpo = documentoDeVentaDePrueba(escenario, { autorizacionFel, tipoDte: 'FACT', tipo: undefined });
  const creada = await cuenta.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return { id: creada.cuerpo.documento.id as string, autorizacionFel };
};

const ligarFactura = (ventaId: string, referencia: string) =>
  cuenta.propietario.post(`${VENTAS}/${ventaId}/documento`, { modulo: 'libro-de-ventas', referencia });

const documentoDeCompra = async (): Promise<{ documentoId: string; lineaId: string }> => {
  const escenario = { proveedorId, conceptoId: conceptoDeGastoId } as Parameters<typeof documentoDePrueba>[0];
  const creado = await cuenta.propietario.post(RUTA_DOCUMENTOS, documentoDePrueba(escenario));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const documentoId = creado.cuerpo.documento.id as string;
  const [linea] = await comoPropietario<{ id: string }>(
    'select id from libro_de_compras.lineas_de_documento where documento_id = $1',
    [documentoId],
  );
  return { documentoId, lineaId: linea!.id };
};

const compraDeGanado = (lineasDelLibro: unknown[] = []) =>
  cuenta.propietario.post(COMPRAS, {
    fecha: '2026-03-01',
    localidadId: finca,
    proveedor: 'Finca Vecina',
    precioTotal: '9000.00',
    moneda: 'GTQ',
    precioIncluyeIva: false,
    animales: [
      {
        arete: `LC${++contador}`,
        especie: 'bovino',
        sexo: 'hembra',
        proposito: 'cria',
        categoria: 'vaca',
        fechaDeNacimiento: '2025-03-01',
        fierroAjeno: 'Fierro X',
      },
    ],
    lineasDelLibro,
  });

const auditadas = (recurso: string, accion: string, registroId: string) =>
  comoPropietario(`select 1 from core.auditoria where recurso = $1 and accion = $2 and registro_id = $3`, [
    recurso,
    accion,
    registroId,
  ]);

const anularDocumentoDeVenta = (cliente: ClienteApi, id: string) =>
  cliente.post(`${RUTA_DOCUMENTOS_DE_VENTA}/${id}/anular`, { causa: 'error_de_captura', motivo: 'Prueba' });

beforeAll(async () => {
  instalarDestinoFalso();
  const modulos = ['terceros', 'parcelas', 'ganaderia', 'libro-de-compras', 'libro-de-ventas'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'GanLibros', usuario: 'propietarioganlibros', modulos });
  await configurarEmpresa(cuenta);
  clienteId = (await registrarCliente(cuenta, 'Distribuidora Quiroa', { nit: nitValido('7654321') })).clienteId;
  proveedorId = (await registrarProveedor(cuenta, 'Veterinaria El Quiroa')).proveedorId;
  const ingreso = await cuenta.propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', {
    nombre: 'Venta de ganado',
    tipo: 'bien',
    activo: true,
  });
  conceptoDeIngresoId = ingreso.cuerpo.id as string;
  const gasto = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    nombre: 'Compra de ganado',
    tipoPorOmision: 'bien',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    activo: true,
  });
  conceptoDeGastoId = gasto.cuerpo.id as string;
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'LIB-1');
  contable = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Conta',
    apellidos: 'Libros',
    permisos: [
      'libro-de-ventas.documentos.ver',
      'libro-de-ventas.documentos.anular',
      'libro-de-compras.documentos.ver',
      'libro-de-compras.documentos.anular',
      'libro-de-compras.documentos.eliminar',
    ],
  });
});

afterAll(() => vi.restoreAllMocks());

describe('venta de ganado ligada a una factura del Libro de ventas', () => {
  it('se liga por la autorización FEL, se desliga con rastro y un documento no sirve a dos ventas', async () => {
    const [ganado, otra] = [await ventaDeGanado(), await ventaDeGanado()];
    const factura = await facturaDeVenta();

    const ligada = await ligarFactura(ganado, factura.autorizacionFel);
    const repetida = await ligarFactura(otra, factura.autorizacionFel);
    const desligada = await cuenta.propietario.delete(`${VENTAS}/${ganado}/documento`);

    expect(ligada.cuerpo).toMatchObject({ documentoDeVentaId: factura.id, sinDocumento: false });
    expect(repetida.cuerpo.error.codigo).toBe('documento_de_venta_ya_ligado');
    expect(desligada.cuerpo.documentoDeVentaId).toBeNull();
    expect(await auditadas('ganaderia.ventas', 'quitar', ganado)).toHaveLength(1);
  });

  it('ligar otra factura sobre una venta ya ligada deja la entrada «quitar» con el documento anterior', async () => {
    const ganado = await ventaDeGanado();
    const [primera, segunda] = [await facturaDeVenta(), await facturaDeVenta()];
    await ligarFactura(ganado, primera.autorizacionFel);
    expect(await auditadas('ganaderia.ventas', 'quitar', ganado)).toHaveLength(0);

    const reemplazo = await ligarFactura(ganado, segunda.autorizacionFel);

    expect(reemplazo.cuerpo.documentoDeVentaId).toBe(segunda.id);
    const rastro = await comoPropietario<{ anterior: { documentoDeVentaId: string } }>(
      `select anterior from core.auditoria where recurso = 'ganaderia.ventas' and accion = 'quitar' and registro_id = $1`,
      [ganado],
    );
    expect(rastro).toHaveLength(1);
    expect(rastro[0]?.anterior.documentoDeVentaId).toBe(primera.id);
  });

  it('al anular la factura (sin destino) la venta queda con «documento anulado», aunque quien anula no vea la finca', async () => {
    const ganado = await ventaDeGanado();
    const factura = await facturaDeVenta();
    await ligarFactura(ganado, factura.autorizacionFel);

    const anulada = await anularDocumentoDeVenta(contable, factura.id);
    const ficha = await cuenta.propietario.get(`${VENTAS}/${ganado}`);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(ficha.cuerpo).toMatchObject({ estado: 'vigente', documentoAnulado: true });
    expect((await contable.get(`${VENTAS}/${ganado}`)).estado).toBe(403);
  });
});

describe('venta de ganado: solo facturas respaldan la entrega', () => {
  it('rechaza ligar una nota de crédito aunque tenga autorización FEL', async () => {
    const ganado = await ventaDeGanado();
    const nota = await facturaDeVenta();
    await comoPropietario(
      `update libro_de_ventas.documentos set tipo = 'nota_de_credito', tipo_dte = 'NCRE', factura_anterior_numero = '1', factura_anterior_fecha = '2026-01-01' where id = $1`,
      [nota.id],
    );

    const rechazo = await ligarFactura(ganado, nota.autorizacionFel);

    expect(rechazo.estado).toBeGreaterThanOrEqual(400);
    expect((await cuenta.propietario.get(`${VENTAS}/${ganado}`)).cuerpo.documentoDeVentaId).toBeNull();
  });
});

describe('compra de ganado ligada al Libro de compras', () => {
  it('liga líneas al registrar, rechaza anular o eliminar el documento y al quitar la línea queda libre', async () => {
    const { documentoId, lineaId } = await documentoDeCompra();
    const hecha = await compraDeGanado([{ lineaDeDocumentoId: lineaId, documentoDeCompraId: documentoId }]);
    const compraId = hecha.cuerpo.compra.id as string;

    const anular = await cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });
    const eliminar = await cuenta.propietario.delete(`${RUTA_DOCUMENTOS}/${documentoId}`);
    const ficha = await cuenta.propietario.get(`${COMPRAS}/${compraId}`);
    const quitada = await cuenta.propietario.delete(`${COMPRAS}/${compraId}/lineas/${ficha.cuerpo.lineas[0].id}`);
    const despues = await cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });

    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    expect(anular.cuerpo.error.codigo).toBe('compra_ligada_en_ganaderia');
    expect(eliminar.cuerpo.error.codigo).toBe('compra_ligada_en_ganaderia');
    expect(quitada.estado).toBe(200);
    expect(await auditadas('ganaderia.compras', 'quitar', compraId)).toHaveLength(1);
    expect(despues.estado).toBe(200);
  });

  it('liga líneas a una compra ya hecha, y quien anula sin ver la finca no recibe el número de la compra', async () => {
    const compraId = (await compraDeGanado()).cuerpo.compra.id as string;
    const { documentoId, lineaId } = await documentoDeCompra();

    const ligada = await cuenta.propietario.post(`${COMPRAS}/${compraId}/lineas`, {
      lineas: [{ lineaDeDocumentoId: lineaId, documentoDeCompraId: documentoId }],
    });
    const rechazo = await contable.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(200);
    expect(rechazo.cuerpo.error.codigo).toBe('compra_ligada_en_ganaderia');
    expect(rechazo.cuerpo.error.mensaje).toContain('no tiene asignada');
    expect(rechazo.cuerpo.error.mensaje).not.toMatch(/\d+\/\d{4}/);
  });

  it('rechaza ligar una línea de un documento de compra ya anulado', async () => {
    const { documentoId, lineaId } = await documentoDeCompra();
    await cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });

    const rechazo = await compraDeGanado([{ lineaDeDocumentoId: lineaId, documentoDeCompraId: documentoId }]);

    expect(rechazo.cuerpo.error.codigo).toBe('documento_de_compra_anulado');
  });

  it('ofrece para ligar solo las líneas vigentes y libres del proveedor, y pide el permiso de editar compras', async () => {
    const libre = await documentoDeCompra();
    const ligada = await documentoDeCompra();
    const anulada = await documentoDeCompra();
    await compraDeGanado([{ lineaDeDocumentoId: ligada.lineaId, documentoDeCompraId: ligada.documentoId }]);
    await cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${anulada.documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });

    const ofrecidas = await cuenta.propietario.get(`${COMPRAS}/lineas-del-libro?proveedorId=${proveedorId}`);
    const otroProveedor = await cuenta.propietario.get(
      `${COMPRAS}/lineas-del-libro?proveedorId=${crypto.randomUUID()}`,
    );
    const sinPermiso = await contable.get(`${COMPRAS}/lineas-del-libro`);

    const ids = (ofrecidas.cuerpo as { lineaDeDocumentoId: string }[]).map((linea) => linea.lineaDeDocumentoId);
    expect(ofrecidas.estado).toBe(200);
    expect(ids).toContain(libre.lineaId);
    expect(ids).not.toContain(ligada.lineaId);
    expect(ids).not.toContain(anulada.lineaId);
    expect(ofrecidas.cuerpo[0]).toMatchObject({ proveedor: 'Veterinaria El Quiroa', total: expect.any(String) });
    expect(otroProveedor.cuerpo).toEqual([]);
    expect(sinPermiso.estado).toBe(403);
  });
});
