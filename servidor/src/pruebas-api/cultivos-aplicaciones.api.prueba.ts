import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearBodega, entrada, kardexDe } from './soporte/escenario-de-kardex.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const RUTA = '/api/cultivos/aplicaciones';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let rubroId = '';
let contador = 0;

/** Un insumo nuevo con 100 unidades en la bodega a Q2.00 cada una y su ficha fitosanitaria. */
async function insumoConExistencia(): Promise<string> {
  const articuloId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const ficha = await propietario.put(`/api/cultivos/datos-de-insumos/${articuloId}`, {
    ingredienteActivo: 'Glifosato',
    diasDeCarencia: 15,
    dosisPorHectarea: '2',
  });
  expect(ficha.estado).toBe(200);
  const compra = await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  expect(compra.estado).toBe(201);
  return articuloId;
}

async function nuevoCiclo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `AP-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `APL-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

const cuerpoDeAplicacion = (cicloId: string, articuloId: string, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-05-10',
  bodegaId,
  rubroId,
  renglones: [{ articuloId, cantidad: '10' }],
  ...cambios,
});

const existenciaDe = async (articuloId: string) =>
  ((await kardexDe(propietario, articuloId)).renglones.at(-1) as { saldoCantidad: string }).saldoCantidad;

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioaplicaciones');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const rubro = await propietario.post('/api/cultivos/rubros', {
    nombre: 'Control fitosanitario',
    orden: 1,
    activo: true,
  });
  rubroId = rubro.cuerpo.id as string;
});

describe('aplicaciones por API', () => {
  it('sacan el insumo de la bodega al costo del kardex, calculan la dosis y la carencia y cargan el ciclo', async () => {
    const articuloId = await insumoConExistencia();
    const cicloId = await nuevoCiclo();

    const creada = await propietario.post(
      RUTA,
      cuerpoDeAplicacion(cicloId, articuloId, { areaTratadaM2: '5000', aplicador: 'Juan Pérez' }),
    );

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ costoTotal: '20.00', carenciaHasta: '2026-05-25', estado: 'vigente' });
    expect(creada.cuerpo.renglones[0]).toMatchObject({
      cantidad: '10.0000',
      dosisPorHectarea: '20.0000',
      diasDeCarencia: 15,
    });
    expect(creada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toEqual([
      'carencia',
      'dosis_mayor_que_la_recomendada',
    ]);
    expect(await existenciaDe(articuloId)).toBe('90.0000');
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(costos.filas).toEqual([expect.objectContaining({ origen: 'insumos', monto: '20.00' })]);
    expect(costos.costoReal).toBe('20.00');
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.estado).toBe('en_curso');
    const documento = await propietario.get(`/api/inventarios/documentos/${creada.cuerpo.documentoDeInventarioId}`);
    expect(documento.cuerpo).toMatchObject({ moduloDeOrigen: 'cultivos', documentoDeOrigenId: creada.cuerpo.id });
  });

  it('sin existencia suficiente Inventarios rechaza y no queda nada en Cultivos', async () => {
    const articuloId = await insumoConExistencia();
    const cicloId = await nuevoCiclo();

    const creada = await propietario.post(
      RUTA,
      cuerpoDeAplicacion(cicloId, articuloId, { renglones: [{ articuloId, cantidad: '1000' }] }),
    );

    expect(creada.cuerpo.error.codigo).toBe('existencia_negativa');
    expect((await propietario.get(`${RUTA}?cicloId=${cicloId}`)).cuerpo).toEqual([]);
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas).toEqual([]);
    expect(await existenciaDe(articuloId)).toBe('100.0000');
  });

  it('valida la forma, el rubro y la fecha antes de tocar la bodega', async () => {
    const articuloId = await insumoConExistencia();
    const cicloId = await nuevoCiclo();

    const sinRubro = await propietario.post(RUTA, cuerpoDeAplicacion(cicloId, articuloId, { rubroId: null }));
    const futura = await propietario.post(RUTA, cuerpoDeAplicacion(cicloId, articuloId, { fecha: '2999-01-01' }));
    const sinInsumos = await propietario.post(RUTA, cuerpoDeAplicacion(cicloId, articuloId, { renglones: [] }));
    const enCero = await propietario.post(
      RUTA,
      cuerpoDeAplicacion(cicloId, articuloId, { renglones: [{ articuloId, cantidad: '0' }] }),
    );

    expect(sinRubro.cuerpo.error.codigo).toBe('rubro_de_aplicacion_requerido');
    expect(futura.cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    expect([sinInsumos.estado, enCero.estado]).toEqual([400, 400]);
    expect(await existenciaDe(articuloId)).toBe('100.0000');
  });

  it('anular devuelve el insumo a la bodega, agrega la fila contraria y deja el rastro', async () => {
    const articuloId = await insumoConExistencia();
    const cicloId = await nuevoCiclo();
    const creada = await propietario.post(RUTA, cuerpoDeAplicacion(cicloId, articuloId));

    const anulada = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Se anotó dos veces' });
    const otra = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'otra vez' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se anotó dos veces' });
    expect(await existenciaDe(articuloId)).toBe('100.0000');
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(costos.filas).toHaveLength(2);
    expect(Number(costos.costoReal)).toBe(0);
    expect(otra.cuerpo.error.codigo).toBe('aplicacion_ya_anulada');
    const rastro = await auditoriaDe(creada.cuerpo.id);
    expect(rastro).toEqual([{ accion: 'anular', recurso: 'cultivos.aplicaciones' }]);
  });

  it('un ciclo con aplicaciones ya no se elimina ni se anula', async () => {
    const articuloId = await insumoConExistencia();
    const cicloId = await nuevoCiclo();
    const creada = await propietario.post(RUTA, cuerpoDeAplicacion(cicloId, articuloId));

    const eliminado = await propietario.delete(`${RUTA_DE_CICLOS}/${cicloId}`);
    const anulado = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/anular`, { motivo: 'Prueba' });

    expect(eliminado.cuerpo.error.codigo).toBe('ciclo_no_planificado');
    expect(anulado.cuerpo.error.codigo).toBe('ciclo_con_movimientos');
    expect((await propietario.get(`${RUTA}/${creada.cuerpo.id}`)).estado).toBe(200);
  });

  it('el rubro con aplicaciones ya no se puede eliminar', async () => {
    const eliminado = await propietario.delete(`/api/cultivos/rubros/${rubroId}`);

    expect(eliminado.cuerpo.error.codigo).toBe('rubro_en_uso');
  });
});
