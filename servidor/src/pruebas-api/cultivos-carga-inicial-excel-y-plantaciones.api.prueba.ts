/** Carga inicial de Cultivos (CU-9): el Excel de ciclos con costo al corte y las plantaciones con su activo existente. */
import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import {
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import {
  CORTE,
  RUTA_DE_CICLOS as RUTA,
  RUTA_DE_PLANTACIONES,
  crearPlantacion,
  crearRubro,
  fijarInicio,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { cargarSaldo as cargarActivo } from './soporte/escenario-de-saldos-de-activos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let vehiculosId = '';
const rubros: Record<string, string> = {};

const fila = (codigo: string, parcela: string, cambios: Record<string, unknown> = {}) => ({
  Código: codigo,
  Nombre: `Ciclo ${codigo}`,
  Localidad: 'SIE-1',
  Clase: 'Anual',
  Cultivo: 'Maíz',
  'Siembra planeada': '2026-05-01',
  Parcela: parcela,
  'Área sembrada': '0.2',
  'Unidad del área': 'manzana',
  ...cambios,
});
const conCosto = (rubro: string, costo: string, cambios: Record<string, unknown> = {}) => ({
  'Rubro del costo acumulado': rubro,
  'Costo acumulado al corte': costo,
  ...cambios,
});

async function cicloPorCodigo(codigo: string) {
  const lista = (await propietario.get(RUTA)).cuerpo as Array<{ id: string; codigo: string }>;
  return (await propietario.get(`${RUTA}/${lista.find((c) => c.codigo === codigo)!.id}`)).cuerpo;
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargainicialexcel', ['activos-fijos']);
  propietario = e.cuenta.propietario;
  for (const nombre of ['Semilla', 'Jornales']) {
    const creado = await propietario.post('/api/cultivos/rubros', { nombre, orden: 1, activo: true });
    rubros[nombre] = creado.cuerpo.id as string;
  }
  for (const codigo of ['EX-1', 'EX-2']) await crearParcelaSembrable(e, { codigo, uso: 'cultivo_anual' });
  await fijarInicio(e);
  vehiculosId = await claseDe(e.cuenta, 'Vehículos');
});

describe('Excel de ciclos con el costo al corte', () => {
  const corte = { 'Fecha de corte del costo': CORTE };

  it('la primera fila trae la siembra y el primer rubro, otra fila de la misma parcela solo suma su rubro y otra parcela se suma', async () => {
    const libro = await libroConFilas(propietario, RUTA, [
      fila('EXC-A', 'EX-1', {
        'Siembra real (carga inicial)': '2026-05-10',
        ...corte,
        ...conCosto('Semilla', '800.00'),
      }),
      fila('EXC-A', 'EX-1', conCosto('Jornales', '450.25')),
      fila('EXC-A', 'EX-2'),
    ]);

    const ensayo = await importarExcel(propietario, RUTA, { contenido: libro, ensayo: true });
    const real = await importarExcel(propietario, RUTA, { contenido: libro, ensayo: false });
    const ciclo = await cicloPorCodigo('EXC-A');
    const costos = (await propietario.get(`${RUTA}/${ciclo.id}/costos`)).cuerpo;

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, errores: [] });
    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, errores: [] });
    expect(ciclo).toMatchObject({ estado: 'en_curso', fechaDeSiembra: '2026-05-10', saldoInicialEn: CORTE });
    expect(ciclo.parcelas).toHaveLength(2);
    expect(costos.costoReal).toBe('1250.25');
  });

  it('el ensayo no deja nada y un error en una fila no guarda ninguna', async () => {
    const libro = await libroConFilas(propietario, RUTA, [
      fila('EXC-B', 'EX-1', { ...corte, ...conCosto('Semilla', '10.00') }),
      fila('EXC-B', 'EX-2', conCosto('Semilla', '5.00')),
    ]);

    const respuesta = await importarExcel(propietario, RUTA, { contenido: libro, ensayo: false });
    const lista = (await propietario.get(RUTA)).cuerpo as Array<{ codigo: string }>;

    expect(respuesta.cuerpo).toMatchObject({ guardado: false, errores: [{ fila: 3 }] });
    expect(lista.map((c) => c.codigo)).not.toContain('EXC-B');
  });

  it('rubro sin costo, o costo sin fecha de corte, se rechaza por fila', async () => {
    const libro = await libroConFilas(propietario, RUTA, [
      fila('EXC-C', 'EX-1', { 'Rubro del costo acumulado': 'Semilla' }),
      fila('EXC-D', 'EX-2', conCosto('Semilla', '5.00')),
    ]);

    const respuesta = await importarExcel(propietario, RUTA, { contenido: libro, ensayo: true });

    expect(respuesta.cuerpo.errores.map((x: { fila: number }) => x.fila)).toEqual([2, 3]);
  });
});

describe('plantaciones con el activo que ya existía', () => {
  const ligar = (id: string, cuerpo: Record<string, unknown>) =>
    propietario.post(`${RUTA_DE_PLANTACIONES}/${id}/ligar-activo`, cuerpo);

  it('pasa a producción con su activo, cierra la formación sin mover costo y no se deshace desde Cultivos', async () => {
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal de 2020' });

    const respuesta = await ligar(plantacion.id, {
      activoFijoId: activo.activoId,
      fechaDeInicioDeProduccion: '2026-06-01',
    });
    const ciclo = (await propietario.get(`${RUTA}/${plantacion.cicloId}`)).cuerpo;
    const deshacer = await propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacion.id}/anular-inicio`, { motivo: 'x' });
    const retirar = await propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacion.id}/retirar`, { causa: 'Renovación' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({
      estado: 'en_produccion',
      activoFijoId: activo.activoId,
      fechaDeInicioDeProduccion: '2026-06-01',
    });
    expect(ciclo.estado).toBe('cerrado');
    expect(deshacer.cuerpo.error.codigo).toBe('plantacion_de_la_carga_inicial');
    expect(retirar.cuerpo.error.codigo).toBe('plantacion_de_la_carga_inicial');
  });

  it('un activo no se liga a dos plantaciones y una fecha desde el inicio de la empresa se rechaza', async () => {
    const primera = await crearPlantacion(e);
    const segunda = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal de 2021' });
    await ligar(primera.id, { activoFijoId: activo.activoId, fechaDeInicioDeProduccion: '2026-06-01' });

    const repetido = await ligar(segunda.id, {
      activoFijoId: activo.activoId,
      fechaDeInicioDeProduccion: '2026-06-01',
    });
    const tarde = await ligar(segunda.id, { activoFijoId: activo.activoId, fechaDeInicioDeProduccion: '2027-02-01' });

    expect(repetido.cuerpo.error.codigo).toBe('activo_no_sirve_para_plantacion');
    expect(tarde.cuerpo.error.codigo).toBe('plantacion_invalida');
  });

  it('con costo de formación en el sistema no se liga: su costo pasa con «iniciar producción»', async () => {
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal de 2022' });
    const rubro = await crearRubro(e);
    await propietario.post(rutaDeSaldo(plantacion.cicloId), {
      fechaDeCorte: CORTE,
      renglones: [{ rubroId: rubro, monto: '300.00' }],
    });

    const respuesta = await ligar(plantacion.id, {
      activoFijoId: activo.activoId,
      fechaDeInicioDeProduccion: '2026-06-01',
    });

    expect(respuesta.cuerpo.error.codigo).toBe('plantacion_con_costo_de_formacion');
  });
  it('se retira cuando su activo ya se dio de baja en Activos fijos, sin pedir otra baja', async () => {
    const plantacion = await crearPlantacion(e);
    const activo = await cargarActivo(e.cuenta, vehiculosId, { descripcion: 'Cafetal de 2019' });
    await ligar(plantacion.id, { activoFijoId: activo.activoId, fechaDeInicioDeProduccion: '2026-06-01' });
    await comoPropietario(
      `update activos_fijos.activos set estado = 'dado_de_baja', fecha_de_baja = '2026-12-01' where id = $1`,
      [activo.activoId],
    );

    const retirada = await propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacion.id}/retirar`, {
      causa: 'Plaga',
      fecha: '2026-12-02',
    });

    expect(retirada.estado, JSON.stringify(retirada.cuerpo)).toBe(200);
    expect(retirada.cuerpo).toMatchObject({ estado: 'retirada', causaDeRetiro: 'Plaga' });
  });
});
