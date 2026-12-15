import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  configurarEmpresa,
  documentoDePrueba,
  instalarDestinoFalso,
  RUTA_DOCUMENTOS,
  registrarProveedor,
} from './soporte/escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const COMPRAS = '/api/ganaderia/compras';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let proveedorId: string;
let terceroId: string;
let conceptoDeGastoId: string;
let contable: ClienteApi;
let sinLibro: ClienteApi;
let contador = 0;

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

const compraDeGanado = (lineasDelLibro: unknown[], vendedor: Record<string, unknown> = { proveedor: 'Finca Vecina' }) =>
  cuenta.propietario.post(COMPRAS, {
    fecha: '2026-03-01',
    localidadId: finca,
    ...vendedor,
    precioTotal: '9000.00',
    moneda: 'GTQ',
    precioIncluyeIva: false,
    animales: [
      {
        arete: `LL${++contador}`,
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

beforeAll(async () => {
  instalarDestinoFalso();
  const modulos = ['terceros', 'parcelas', 'ganaderia', 'libro-de-compras'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'GanLineas', usuario: 'propietarioganlineas', modulos });
  await configurarEmpresa(cuenta);
  ({ proveedorId, terceroId } = await registrarProveedor(cuenta, 'Veterinaria El Quiroa'));
  const gasto = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    nombre: 'Compra de ganado',
    tipoPorOmision: 'bien',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    activo: true,
  });
  conceptoDeGastoId = gasto.cuerpo.id as string;
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'LIN-1');
  contable = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Conta',
    apellidos: 'Lineas',
    permisos: ['libro-de-compras.documentos.ver'],
  });
  sinLibro = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Libro',
    permisos: ['ganaderia.compras.ver', 'ganaderia.compras.editar'],
  });
});

afterAll(() => vi.restoreAllMocks());

describe('líneas del Libro de compras que se pueden ligar a una compra de ganado', () => {
  it('ofrece solo las vigentes y libres del proveedor, y pide el permiso de editar compras', async () => {
    const libre = await documentoDeCompra();
    const ligada = await documentoDeCompra();
    const anulada = await documentoDeCompra();
    await compraDeGanado([{ lineaDeDocumentoId: ligada.lineaId, documentoDeCompraId: ligada.documentoId }]);
    const compraConTercero = await compraDeGanado([], { proveedorId: terceroId });
    expect(compraConTercero.estado, JSON.stringify(compraConTercero.cuerpo)).toBe(201);
    const terceroDeLaCompra = compraConTercero.cuerpo.compra.proveedorId as string;
    await cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${anulada.documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });

    const ofrecidas = await cuenta.propietario.get(`${COMPRAS}/lineas-del-libro?terceroId=${terceroDeLaCompra}`);
    const otroProveedor = await cuenta.propietario.get(`${COMPRAS}/lineas-del-libro?terceroId=${crypto.randomUUID()}`);
    const sinPermiso = await contable.get(`${COMPRAS}/lineas-del-libro`);
    const sinPermisoDelLibro = await sinLibro.get(`${COMPRAS}/lineas-del-libro`);

    const ids = (ofrecidas.cuerpo as { lineaDeDocumentoId: string }[]).map((linea) => linea.lineaDeDocumentoId);
    expect(ofrecidas.estado).toBe(200);
    expect(ids).toContain(libre.lineaId);
    expect(ids).not.toContain(ligada.lineaId);
    expect(ids).not.toContain(anulada.lineaId);
    expect(ofrecidas.cuerpo[0]).toMatchObject({ proveedor: 'Veterinaria El Quiroa', total: expect.any(String) });
    expect(otroProveedor.cuerpo).toEqual([]);
    expect(sinPermiso.estado).toBe(403);
    expect(sinPermisoDelLibro.estado).toBe(403);
  });
});
