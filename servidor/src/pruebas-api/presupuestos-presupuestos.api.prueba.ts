import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { publicarModulo } from './soporte/publicar-permisos.js';

const RUTA = '/api/presupuestos/presupuestos';
const RUBROS = '/api/presupuestos/rubros';
const EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;
let rubroId = '';
let anio = 2030;

beforeAll(async () => {
  publicarModulo('presupuestos');
  const modulos = ['presupuestos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Planes', usuario: 'duenoplanes', modulos });
  otra = await darDeAltaCuenta(entorno, { nombre: 'Vecinos', usuario: 'duenovecino', modulos });
  const rubro = await cuenta.propietario.post(RUBROS, { nombre: 'Abonos', orden: 1, mide: 'compra' });
  expect(rubro.estado).toBe(201);
  rubroId = rubro.cuerpo.id;
});

/** Cada presupuesto en su propio año, para que no se disputen el principal. */
async function presupuesto() {
  const mesInicial = `${++anio}-01-01`;
  const creado = await cuenta.propietario.post(RUTA, { nombre: `Plan ${anio}`, mesInicial, meses: 12 });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return { id: creado.cuerpo.id as string, mes: `${anio}-03-01` };
}

const renglon = (mes: string, cambios: Record<string, unknown> = {}) => ({
  rubroId,
  mes,
  monto: '1000.00',
  ...cambios,
});

async function aprobado() {
  const { id, mes } = await presupuesto();
  const creado = await cuenta.propietario.post(`${RUTA}/${id}/renglones`, renglon(mes));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const aprobacion = await cuenta.propietario.post(`${RUTA}/${id}/aprobar`, {});
  expect(aprobacion.estado, JSON.stringify(aprobacion.cuerpo)).toBe(200);
  return { id, mes, renglonId: creado.cuerpo.id as string, aprobacion: aprobacion.cuerpo };
}

/** Lo que la base deja hacer a la aplicación, saltándose los casos de uso. */
async function comoLaAplicacion(consulta: string, parametros: unknown[]) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query(`select set_config('app.empresa_id', $1, false)`, [cuenta.empresaId]);
    return await conexion.query(consulta, parametros);
  } finally {
    await conexion.end();
  }
}

describe('el presupuesto por API', () => {
  it('nace en borrador, lleva renglones y se aprueba', async () => {
    const { aprobacion } = await aprobado();

    expect(aprobacion).toMatchObject({ estado: 'aprobado', fuenteDelReal: 'ninguna', esPrincipal: true });
    expect(aprobacion.renglones).toMatchObject([
      { rubroNombre: 'Abonos', mide: 'compra', monto: '1000.00', montoVigente: '1000.00' },
    ]);
  });

  it('cambia y quita un renglón, y no por medio de otro presupuesto', async () => {
    const { id, mes } = await presupuesto();
    const ajeno = await presupuesto();
    const creado = await cuenta.propietario.post(`${RUTA}/${id}/renglones`, renglon(mes));
    const ruta = `${RUTA}/${id}/renglones/${creado.cuerpo.id}`;
    const porOtro = `${RUTA}/${ajeno.id}/renglones/${creado.cuerpo.id}`;

    expect((await cuenta.propietario.put(porOtro, renglon(ajeno.mes))).estado).toBe(404);
    expect((await cuenta.propietario.delete(porOtro)).estado).toBe(404);
    const cambiado = await cuenta.propietario.put(ruta, renglon(mes, { monto: '75' }));
    expect(cambiado.cuerpo).toMatchObject({ id: creado.cuerpo.id, monto: '75.00', montoVigente: '75.00' });
    expect((await cuenta.propietario.delete(ruta)).estado).toBe(204);
    expect((await cuenta.propietario.delete(ruta)).estado).toBe(404);
  });

  it('amplía y traslada sin tocar el original, y deja el historial', async () => {
    const { id, mes } = await presupuesto();
    const renglones = `${RUTA}/${id}/renglones`;
    const uno = (await cuenta.propietario.post(renglones, renglon(mes))).cuerpo.id;
    const dos = (await cuenta.propietario.post(renglones, renglon(mes, { monto: '50' }))).cuerpo.id;
    await cuenta.propietario.post(`${RUTA}/${id}/aprobar`, {});
    const cambios = `${RUTA}/${id}/cambios`;

    await cuenta.propietario.post(cambios, { clase: 'ampliacion', renglonId: uno, monto: '200' });
    const traslado = { clase: 'traslado', renglonId: uno, renglonDestinoId: dos, monto: '300', motivo: 'Faltó' };
    const final = await cuenta.propietario.post(cambios, traslado);
    const demasiado = await cuenta.propietario.post(cambios, { clase: 'reduccion', renglonId: uno, monto: '901' });

    expect(final.cuerpo.renglones.map((r: { montoVigente: string }) => r.montoVigente)).toEqual(['900.00', '350.00']);
    expect(demasiado.estado).toBe(422);
    const historial = (await cuenta.propietario.get(cambios)).cuerpo as { monto: string }[];
    expect(historial.map((c) => c.monto).sort()).toEqual(['-300.00', '200.00', '300.00']);
  });

  it('lo aprobado no se cambia ni con la base: disparadores y privilegios', async () => {
    const { id, renglonId } = await aprobado();

    const editar = await cuenta.propietario.delete(`${RUTA}/${id}/renglones/${renglonId}`);
    expect(editar.cuerpo.error.codigo).toBe('presupuesto_no_editable');
    const intentos = [
      ['update presupuestos.renglones set monto_original = 1 where id = $1', renglonId],
      ['delete from presupuestos.renglones where id = $1', renglonId],
      [`update presupuestos.presupuestos set estado = 'borrador' where id = $1`, id],
      ['delete from presupuestos.presupuestos where id = $1', id],
    ] as const;
    for (const [consulta, registro] of intentos)
      await expect(comoLaAplicacion(consulta, [registro])).rejects.toThrow('presupuesto_no_editable');
    await expect(comoLaAplicacion('delete from presupuestos.cambios', [])).rejects.toThrow('permission denied');
  });

  it('un borrador se elimina con sus renglones', async () => {
    const { id, mes } = await presupuesto();
    await cuenta.propietario.post(`${RUTA}/${id}/renglones`, renglon(mes));

    expect((await cuenta.propietario.delete(`${RUTA}/${id}`)).estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
  });

  it('solo uno es el principal en cada mes', async () => {
    const primero = await aprobado();
    const copia = await cuenta.propietario.post(`${RUTA}/${primero.id}/copiar`, {
      nombre: 'Otra versión',
      mesInicial: primero.mes.replace('-03-', '-01-'),
    });
    const id = copia.cuerpo.presupuesto.id;
    const aprobacion = await cuenta.propietario.post(`${RUTA}/${id}/aprobar`, {});
    const disputa = { esPrincipal: true, motivo: 'Es el nuevo' };

    expect(aprobacion.cuerpo.esPrincipal).toBe(false);
    const rechazo = await cuenta.propietario.put(`${RUTA}/${id}/principal`, disputa);
    expect(rechazo.cuerpo.error.mensaje).toContain('ya es el principal');
    const quitar = { esPrincipal: false, motivo: 'Se reemplaza' };
    await cuenta.propietario.put(`${RUTA}/${primero.id}/principal`, quitar);
    expect((await cuenta.propietario.put(`${RUTA}/${id}/principal`, disputa)).cuerpo.esPrincipal).toBe(true);
  });

  it('importa renglones solo a un borrador y exporta con lo vigente', async () => {
    const { id, renglonId } = await aprobado();
    await cuenta.propietario.post(`${RUTA}/${id}/cambios`, { clase: 'ampliacion', renglonId, monto: '1' });
    const exportado = await cuenta.propietario.get(`${RUTA}/${id}/renglones/exportar`);
    const archivo = { nombreArchivo: 'p.xlsx', tipoMime: EXCEL, contenido: exportado.cuerpo };
    const copia = await cuenta.propietario.post(`${RUTA}/${id}/copiar`, {
      nombre: 'Del año que viene',
      mesInicial: `${anio}-01-01`,
    });
    const borrador = `${RUTA}/${copia.cuerpo.presupuesto.id}`;

    const enAprobado = await cuenta.propietario.subirImagen('POST', `${RUTA}/${id}/renglones/importar`, archivo);
    const importado = await cuenta.propietario.subirImagen(
      'POST',
      `${borrador}/renglones/importar?ensayo=false`,
      archivo,
    );

    expect(exportado.estado).toBe(200);
    expect(enAprobado.cuerpo).toMatchObject({ guardado: false });
    expect(importado.cuerpo).toMatchObject({ guardado: true, filas: 1 });
    expect((await cuenta.propietario.get(borrador)).cuerpo.renglones).toHaveLength(2);
  });

  it('con la variable encendida, todo cambio pide motivo', async () => {
    const { id, renglonId } = await aprobado();
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const variable = '/api/configuracion/presupuestos.cambios.exigir_motivo';
    const encendida = await entorno.soporte.put(variable, { nivel: 'empresa', valor: true, motivo: 'Control' });
    const ampliacion = { clase: 'ampliacion', renglonId, monto: '10' };

    const sinMotivo = await cuenta.propietario.post(`${RUTA}/${id}/cambios`, ampliacion);
    const conMotivo = await cuenta.propietario.post(`${RUTA}/${id}/cambios`, { ...ampliacion, motivo: 'Subió' });

    expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBeLessThan(300);
    expect([sinMotivo.estado, conMotivo.estado]).toEqual([400, 200]);
  });

  it('cada acción pide su permiso y otra empresa no ve nada', async () => {
    const { id } = await aprobado();
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['presupuestos.presupuestos.ver'],
    });

    expect((await lector.get(`${RUTA}/${id}`)).estado).toBe(200);
    expect((await lector.post(`${RUTA}/${id}/cambios`, {})).estado).not.toBe(200);
    expect((await lector.post(`${RUTA}/${id}/aprobar`, {})).estado).toBe(403);
    expect((await lector.get(`${RUTA}/${id}/renglones/exportar`)).estado).toBe(403);
    expect((await otra.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await otra.propietario.get(`${RUTA}/${id}/cambios`)).estado).toBe(404);
    expect((await otra.propietario.get(RUTA)).cuerpo).toEqual([]);
  });
});
