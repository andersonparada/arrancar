/** La parte de un costo adicional que toca una obra llega al activo en construcción y se anula con él (CT-INV-b §8). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional } from './soporte/escenario-de-notas.js';

const entorno = usarEntornoApi();
const ACTIVOS = '/api/activos-fijos/activos';
let h: EscenarioDeHechosDeInventarios;
let claseId: string;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'costoenobra', { modulosExtra: ['activos-fijos'] });
  claseId = await claseDe(h.e.cuenta, 'Vehículos');
});

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

/** Diez libras de Q1,000 recibidas, cinco de ellas puestas en una obra. */
async function obraConCompra() {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 1000 });
  const activo = await h.propietario.post(ACTIVOS, datosDeActivo(claseId));
  ok(activo);
  const salida = await h.propietario.post('/api/inventarios/salidas', {
    fecha: haceDias(6),
    bodegaId: h.e.bodegaId,
    destino: 'obra_de_activo_fijo',
    conceptoDeGastoId: null,
    localidadId: null,
    departamentoId: null,
    activoFijoId: activo.cuerpo.id,
    usoDeLaObra: 'material_de_obra',
    entregadoA: 'Pedro',
    observaciones: null,
    renglones: [{ articuloId, cantidad: '5', loteId: null, unidadId: null, costoTotal: null }],
  });
  ok(salida);
  return { compra, activoId: activo.cuerpo.id as string, salidaId: salida.cuerpo.id as string };
}

const costosVigentes = async (activoId: string) =>
  ((await h.propietario.get(`${ACTIVOS}/${activoId}/costos`)).cuerpo.costos as Array<Record<string, any>>)
    .filter((costo) => costo.estado !== 'anulado')
    .map((costo) => Number(costo.monto))
    .sort((a, b) => a - b);

describe('un costo adicional sobre lo puesto en una obra', () => {
  it('llega al activo en construcción y se anula con el costo adicional', async () => {
    const { compra, activoId } = await obraConCompra();

    const flete = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' });
    ok(flete);
    expect(await costosVigentes(activoId)).toEqual([50, 500]);

    const anulado = await h.propietario.post(`/api/inventarios/costos-adicionales/${flete.cuerpo.id}/anular`, {
      motivo: 'Mal',
    });
    ok(anulado, 200);
    expect(await costosVigentes(activoId)).toEqual([500]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('con el activo ya en uso no se le manda nada y el hecho espera al contador', async () => {
    const { compra, activoId } = await obraConCompra();
    ok(await h.propietario.post(`${ACTIVOS}/${activoId}/poner-en-uso`, { fechaDeInicioDeUso: haceDias(4) }), 200);

    ok(await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' }));

    expect(await costosVigentes(activoId)).toEqual([500]);
    expect(await h.hechosConError()).toContainEqual({
      nombre: 'inventarios.costo_ajustado',
      error_codigo: 'obra_en_uso',
    });
  });
});
