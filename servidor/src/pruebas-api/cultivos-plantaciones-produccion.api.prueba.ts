/** Paso de una plantación a producción, su deshecho y su retiro (CU-8): Activos fijos, auxiliar, campañas y permisos. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let contador = 0;

interface PlantacionDePrueba {
  id: string;
  cicloId: string;
}

async function nuevaPlantacion(escenario = e): Promise<PlantacionDePrueba> {
  const parcelaId = await crearParcelaSembrable(escenario, {
    codigo: `PP-${(contador += 1)}`,
    uso: 'cultivo_permanente',
  });
  const creada = await escenario.cuenta.propietario.post(RUTA_DE_PLANTACIONES, {
    codigo: `PLP-${contador}`,
    localidadId: escenario.localidadId,
    cultivoId: escenario.permanenteId,
    fechaDeSiembra: '2026-03-01',
    plantas: 1000,
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return { id: creada.cuerpo.id as string, cicloId: creada.cuerpo.cicloDeFormacionId as string };
}

/** Q20.00 de insumos aplicados a la formación (10 de las 100 unidades que costaron Q200). */
async function cargarFormacion(plantacion: PlantacionDePrueba): Promise<void> {
  const insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', {
    nombre: `Rubro PP ${contador}`,
    orden: 1,
    activo: true,
  });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId: plantacion.cicloId,
    fecha: '2026-05-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

const rutaDe = (id: string, accion: string) => `${RUTA_DE_PLANTACIONES}/${id}/${accion}`;
const iniciar = (id: string, cuerpo: Record<string, unknown> = { fecha: '2026-09-10' }, cliente = propietario) =>
  cliente.post(rutaDe(id, 'iniciar-produccion'), cuerpo);

async function saldoDelAuxiliar(cicloId: string): Promise<number> {
  const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
  return costos.filas.reduce((suma: number, fila: { monto: string }) => suma + Number(fila.monto), 0);
}

/** Una campaña sin anular de la plantación; la API todavía no las crea, así que se arma directo en la base. */
async function abrirCampana(plantacion: PlantacionDePrueba): Promise<string> {
  const [ciclo] = await comoPropietario<{ id: string }>(
    `insert into cultivos.ciclos (id, empresa_id, codigo, nombre, localidad_id, clase, cultivo_id, plantacion_id,
       fecha_de_siembra_planeada, estado)
     select gen_random_uuid(), empresa_id, 'CAMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), 'Campaña', localidad_id, 'campana',
       cultivo_id, plantacion_id, '2026-10-01', 'en_curso'
     from cultivos.ciclos where id = $1 returning id`,
    [plantacion.cicloId],
  );
  return ciclo!.id;
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'plantacionesproduccion', ['activos-fijos']);
  propietario = e.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
});

describe('pasar una plantación a producción', () => {
  it('con movimientos de la formación posteriores a la fecha se rechaza y los lista; con una fecha posterior pasa', async () => {
    const plantacion = await nuevaPlantacion();
    await cargarFormacion(plantacion);

    const antes = await iniciar(plantacion.id, { fecha: '2026-04-01' });
    const despues = await iniciar(plantacion.id, { fecha: '2026-09-10' });

    expect(antes.estado, JSON.stringify(antes.cuerpo)).toBe(422);
    expect(antes.cuerpo.error.codigo).toBe('movimientos_de_formacion_posteriores');
    expect(antes.cuerpo.error.mensaje).toContain('Pase estos movimientos a la campaña o elija una fecha posterior');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
  });

  it('una formación sin costo no se capitaliza y el ciclo de formación no se cierra con cerrar', async () => {
    const plantacion = await nuevaPlantacion();

    const sinCosto = await iniciar(plantacion.id);
    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${plantacion.cicloId}/cerrar`, {});

    expect(sinCosto.cuerpo.error.codigo).toBe('formacion_sin_costo');
    expect(cierre.cuerpo.error.codigo).toBe('cierre_de_formacion');
  });

  it('entrega el costo acumulado a Activos fijos, cierra la formación, deja el auxiliar en cero y avisa', async () => {
    const plantacion = await nuevaPlantacion();
    await cargarFormacion(plantacion);

    const respuesta = await iniciar(plantacion.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.plantacion).toMatchObject({
      estado: 'en_produccion',
      fechaDeInicioDeProduccion: '2026-09-10',
    });
    expect(respuesta.cuerpo.avisos).toEqual([expect.objectContaining({ codigo: 'meses_de_formacion_distintos' })]);
    const activo = await propietario.get(`/api/activos-fijos/activos/${respuesta.cuerpo.plantacion.activoFijoId}`);
    expect(activo.estado, JSON.stringify(activo.cuerpo)).toBe(200);
    const formacion = (await propietario.get(`${RUTA_DE_CICLOS}/${plantacion.cicloId}`)).cuerpo;
    expect(formacion).toMatchObject({ estado: 'cerrado', fechaDeCierre: '2026-09-10' });
    expect(await saldoDelAuxiliar(plantacion.cicloId)).toBe(0);
    expect((await auditoriaDe(plantacion.id)).map((fila) => fila.accion)).toEqual(['cerrar']);
    expect((await iniciar(plantacion.id)).cuerpo.error.codigo).toBe('plantacion_no_productiva');
  });

  it('deshacerlo reabre la formación, devuelve su saldo y quita el activo; con campañas no se puede', async () => {
    const plantacion = await nuevaPlantacion();
    await cargarFormacion(plantacion);
    const activoId = (await iniciar(plantacion.id)).cuerpo.plantacion.activoFijoId as string;
    const campanaId = await abrirCampana(plantacion);

    const conCampana = await propietario.post(rutaDe(plantacion.id, 'anular-inicio'), { motivo: 'Fue un error' });
    await comoPropietario(
      "update cultivos.ciclos set estado = 'anulado', fecha_de_anulacion = '2026-10-02', anulado_en = now(), anulado_por = (select creado_por from cultivos.ciclos where clase <> 'campana' and plantacion_id = (select plantacion_id from cultivos.ciclos where id = $1) limit 1), motivo_de_anulacion = 'x' where id = $1",
      [campanaId],
    );
    const sinMotivo = await propietario.post(rutaDe(plantacion.id, 'anular-inicio'), {});
    const deshecho = await propietario.post(rutaDe(plantacion.id, 'anular-inicio'), { motivo: 'Fue un error' });

    expect(conCampana.cuerpo.error.codigo).toBe('plantacion_con_campanas');
    expect(sinMotivo.estado).toBe(400);
    expect(deshecho.estado, JSON.stringify(deshecho.cuerpo)).toBe(200);
    expect(deshecho.cuerpo.plantacion).toMatchObject({
      estado: 'en_formacion',
      fechaDeInicioDeProduccion: null,
      activoFijoId: null,
    });
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${plantacion.cicloId}`)).cuerpo).toMatchObject({
      estado: 'en_curso',
      fechaDeCierre: null,
    });
    expect(await saldoDelAuxiliar(plantacion.cicloId)).toBe(20);
    expect((await propietario.get(`/api/activos-fijos/activos/${activoId}`)).estado).toBe(404);
    expect((await auditoriaDe(plantacion.id)).map((fila) => fila.accion)).toEqual(['cerrar', 'reabrir']);
    const otra = await iniciar(plantacion.id);
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
  });
});

describe('retirar una plantación', () => {
  it('da de baja su activo y queda retirada; con una campaña abierta no se puede', async () => {
    const plantacion = await nuevaPlantacion();
    await cargarFormacion(plantacion);
    const activoId = (await iniciar(plantacion.id)).cuerpo.plantacion.activoFijoId as string;
    const campanaId = await abrirCampana(plantacion);

    const conCampana = await propietario.post(rutaDe(plantacion.id, 'retirar'), { causa: 'Renovación' });
    await comoPropietario(
      "update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-11-01' where id = $1",
      [campanaId],
    );
    const sinCausa = await propietario.post(rutaDe(plantacion.id, 'retirar'), {});
    const retirada = await propietario.post(rutaDe(plantacion.id, 'retirar'), {
      causa: 'Renovación',
      fecha: '2026-11-15',
    });

    expect(conCampana.cuerpo.error.codigo).toBe('plantacion_con_campanas');
    expect(sinCausa.estado).toBe(400);
    expect(retirada.estado, JSON.stringify(retirada.cuerpo)).toBe(200);
    expect(retirada.cuerpo).toMatchObject({
      estado: 'retirada',
      fechaDeRetiro: '2026-11-15',
      causaDeRetiro: 'Renovación',
    });
    expect((await propietario.get(`/api/activos-fijos/activos/${activoId}`)).cuerpo.estado).toBe('dado_de_baja');
    expect((await auditoriaDe(plantacion.id)).map((fila) => fila.accion)).toEqual(['cerrar', 'inactivar']);
    expect((await propietario.post(rutaDe(plantacion.id, 'retirar'), { causa: 'otra vez' })).cuerpo.error.codigo).toBe(
      'plantacion_no_productiva',
    );
  });
});

describe('permisos y módulos', () => {
  it('sin los permisos propios las rutas son 403', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Sin',
      apellidos: 'Produccion',
      permisos: ['cultivos.plantaciones.ver', 'cultivos.plantaciones.editar'],
    });
    const id = randomUUID();

    expect((await iniciar(id, {}, sinPermiso)).estado).toBe(403);
    expect((await sinPermiso.post(rutaDe(id, 'anular-inicio'), { motivo: 'x' })).estado).toBe(403);
    expect((await sinPermiso.post(rutaDe(id, 'retirar'), { causa: 'x' })).estado).toBe(403);
  });

  it('con Activos fijos apagado se rechaza con requiere_activos_fijos', async () => {
    const sinActivos = await armarEscenarioDeSiembras(entorno, 'plantacionessinactivos');
    const plantacion = await nuevaPlantacion(sinActivos);

    const respuesta = await sinActivos.cuenta.propietario.post(rutaDe(plantacion.id, 'iniciar-produccion'), {});

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('requiere_activos_fijos');
  });
});
