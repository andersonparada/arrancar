/**
 * Inventario físico (AF-12): abrir con la lista esperada de la localidad, contar por código o por id, cantidad encontrada
 * en los grupos, sobrantes, anular con auditoría, permisos y aislamiento entre cuentas.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  INVENTARIOS,
  prepararInventarios,
  type EscenarioDeInventarioFisico,
} from './soporte/escenario-de-inventario-fisico.js';

const entorno = usarEntornoApi();
let h: EscenarioDeInventarioFisico;
let ajena: CuentaDePrueba;

beforeAll(async () => {
  instalarDestinoFalso();
  h = await prepararInventarios(entorno, 'afinventarios');

  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Inventarios ajena',
    usuario: 'propietarioinventariosajeno',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos'],
  });
});

afterAll(() => vi.restoreAllMocks());

describe('abrir y contar', () => {
  it('copia la lista esperada de la localidad, numera y no deja dos en curso', async () => {
    const tractor = await h.activoEn(h.finca);
    const sillas = await h.activoEn(h.finca, { cantidad: 50 });
    const ajeno = await h.activoEn(h.bodega);

    const abierto = await h.abrir();

    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
    expect(abierto.cuerpo).toMatchObject({ estado: 'en_curso', localidadNombre: 'Finca La Esperanza' });
    const ids = abierto.cuerpo.lineas.map((l: { activoId: string }) => l.activoId);
    expect(ids).toEqual(expect.arrayContaining([tractor.id, sillas.id]));
    expect(ids).not.toContain(ajeno.id);
    expect(abierto.cuerpo.lineas.find((l: { activoId: string }) => l.activoId === sillas.id)).toMatchObject({
      cantidadEsperada: 50,
      resultado: 'pendiente',
    });
    const segundo = await h.abrir();
    expect([segundo.estado, segundo.cuerpo.error.codigo]).toEqual([422, 'inventario_en_curso_en_la_localidad']);
    await h.cuenta.propietario.post(`${INVENTARIOS}/${abierto.cuerpo.id}/anular`, { motivo: 'Solo era una prueba' });
  });

  it('cuenta por código y por id; un grupo pide la cantidad; lo de otra localidad es sobrante', async () => {
    const tractor = await h.activoEn(h.finca);
    const sillas = await h.activoEn(h.finca, { cantidad: 50 });
    const ajeno = await h.activoEn(h.bodega);
    const { cuerpo: inventario } = await h.abrir();

    const porCodigo = await h.contar(inventario.id, { codigo: tractor.codigo.toLowerCase(), estadoFisico: 'regular' });
    const sinCantidad = await h.contar(inventario.id, { activoId: sillas.id });
    const conCantidad = await h.contar(inventario.id, {
      activoId: sillas.id,
      cantidadEncontrada: 48,
      leidoPorQr: true,
    });
    const deOtra = await h.contar(inventario.id, { codigo: ajeno.codigo });

    expect(porCodigo.cuerpo).toMatchObject({
      tipo: 'linea',
      linea: { resultado: 'encontrado', estadoFisico: 'regular' },
    });
    expect([sinCantidad.estado, sinCantidad.cuerpo.error.codigo]).toEqual([400, 'inventario_invalido']);
    expect(conCantidad.cuerpo).toMatchObject({
      linea: { cantidadEsperada: 50, cantidadEncontrada: 48, leidoPorQr: true },
    });
    expect(deOtra.cuerpo).toMatchObject({ tipo: 'sobrante', sobrante: { codigoLeido: ajeno.codigo } });
    expect(deOtra.cuerpo.aviso).toContain('Bodega Central');
    expect((await h.detalle(inventario.id)).conteo).toMatchObject({ encontrados: 2, sobrantes: 1 });
    await h.anular(inventario.id);
  });

  it('anota un sobrante a mano y el conteo del activo se puede corregir', async () => {
    const tractor = await h.activoEn(h.finca);
    const { cuerpo: inventario } = await h.abrir();

    const sobrante = await h.cuenta.propietario.post(`${INVENTARIOS}/${inventario.id}/sobrantes`, {
      descripcion: 'Una escalera sin etiqueta',
    });
    await h.contar(inventario.id, { activoId: tractor.id });
    const recontado = await h.contar(inventario.id, { activoId: tractor.id, resultado: 'no_encontrado' });

    expect(sobrante.estado, JSON.stringify(sobrante.cuerpo)).toBe(201);
    expect(recontado.cuerpo).toMatchObject({ linea: { resultado: 'no_encontrado' } });
    await h.anular(inventario.id);
  });
});

describe('anular, permisos y aislamiento', () => {
  it('anula uno en curso con auditoría y libera la localidad; uno cerrado no se anula', async () => {
    await h.activoEn(h.bodega);
    const { cuerpo: inventario } = await h.abrir(h.bodega);

    const anulado = await h.cuenta.propietario.post(`${INVENTARIOS}/${inventario.id}/anular`, {
      motivo: 'Se abrió por error',
    });

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se abrió por error' });
    const auditoria = await comoPropietario<{ anterior: { estado: string } }>(
      "select anterior from core.auditoria where recurso = 'activos-fijos.inventarios' and accion = 'anular' and registro_id = $1",
      [inventario.id],
    );
    expect(auditoria).toHaveLength(1);
    expect(auditoria[0]!.anterior).toMatchObject({ estado: 'en_curso' });
    const nuevo = await h.abrir(h.bodega);
    expect(nuevo.estado).toBe(201);
    await h.cerrar(nuevo.cuerpo.id);
    const tarde = await h.cuenta.propietario.post(`${INVENTARIOS}/${nuevo.cuerpo.id}/anular`, { motivo: 'Tarde' });
    expect([tarde.estado, tarde.cuerpo.error.codigo]).toEqual([422, 'inventario_no_en_curso']);
  });

  it('cada acción exige su permiso y otra cuenta no ve nada', async () => {
    const solo = await crearUsuarioConPermisos(entorno, h.cuenta, {
      nombres: 'Inventario Cuenta',
      apellidos: 'Solo',
      permisos: ['activos-fijos.inventarios.crear', 'activos-fijos.inventarios.contar'],
    });
    const abierto = await solo.post(INVENTARIOS, { localidadId: null, participantes: 'Equipo' });
    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
    const id = abierto.cuerpo.id as string;

    const ver = await solo.get(`${INVENTARIOS}/${id}`);
    const lista = await solo.get(INVENTARIOS);
    const cierra = await solo.post(`${INVENTARIOS}/${id}/cerrar`, { confirmarPendientes: true });
    const anula = await solo.post(`${INVENTARIOS}/${id}/anular`, { motivo: 'x' });
    const ajenaVe = await ajena.propietario.get(`${INVENTARIOS}/${id}`);
    const ajenaCuenta = await ajena.propietario.post(`${INVENTARIOS}/${id}/contar`, { codigo: 'X' });

    expect([ver.estado, lista.estado, cierra.estado, anula.estado]).toEqual([403, 403, 403, 403]);
    expect([ajenaVe.estado, ajenaCuenta.estado]).toEqual([404, 404]);
    await h.cuenta.propietario.post(`${INVENTARIOS}/${id}/anular`, { motivo: 'Solo era una prueba' });
  });
});
