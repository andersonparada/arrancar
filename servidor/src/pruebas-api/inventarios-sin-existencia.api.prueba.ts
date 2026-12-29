/** PRO-0c: lo que se hace al vender no entra, no se cuenta ni se muestra en cero; con saldo, sigue hasta que se acaba. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { abrirConteo, contar } from './soporte/escenario-de-conteos.js';
import {
  crearArticulo,
  crearBodega,
  entrada,
  prepararKardex,
  salida,
  type EscenarioDeKardex,
} from './soporte/escenario-de-kardex.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let operador: Operador;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'sinexistencia');
  operador = await operadorDeLaCuenta(e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const propietario = () => e.cuenta.propietario;
const marcar = (articuloId: string, llevaExistencia: boolean) =>
  mediador.enviar(operador, 'inventarios.marcar_si_lleva_existencia', { articuloId, llevaExistencia });

const entrar = (bodegaId: string, articuloId: string, cantidad: string) =>
  entrada(propietario(), {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad, costoTotal: '10.00' }],
  });

const sacar = (bodegaId: string, articuloId: string, cantidad: string) =>
  salida(propietario(), e, { bodegaId, fecha: '2026-03-02', renglones: [{ articuloId, cantidad }] });

/** Una bodega propia con el artículo «split» en ella. */
async function splitCon(cantidad: string) {
  const bodegaId = await crearBodega(propietario());
  const articuloId = await crearArticulo(propietario(), e.referencias);
  expect((await entrar(bodegaId, articuloId, cantidad)).estado).toBe(201);
  return { bodegaId, articuloId };
}

const enCero = async (bodegaId: string) =>
  (await propietario().get(`/api/inventarios/existencias?bodegaId=${bodegaId}&incluirEnCero=true`)).cuerpo;

const lineasDelConteo = async (bodegaId: string) => {
  const conteo = await abrirConteo(propietario(), bodegaId);
  expect(conteo.estado, JSON.stringify(conteo.cuerpo)).toBe(201);
  return { id: conteo.cuerpo.id as string, lineas: conteo.cuerpo.lineas as Array<{ articuloId: string }> };
};

describe('un artículo que no lleva existencia', () => {
  it('con saldo sale en el conteo, se puede sacar y no admite entradas ni sobrantes', async () => {
    const { bodegaId, articuloId } = await splitCon('5');
    expect(await marcar(articuloId, false)).toEqual({ cambio: true });

    const rechazada = await entrar(bodegaId, articuloId, '1');
    const conteo = await lineasDelConteo(bodegaId);
    const sobra = await contar(propietario(), conteo.id, { articuloId, contado: '6' });
    const justo = await contar(propietario(), conteo.id, { articuloId, contado: '5' });

    expect(rechazada.cuerpo.error.codigo).toBe('articulo_sin_existencia');
    expect(conteo.lineas).toMatchObject([{ articuloId }]);
    expect(sobra.cuerpo.error.codigo).toBe('articulo_sin_existencia');
    expect(justo.estado, JSON.stringify(justo.cuerpo)).toBe(200);
    expect(await enCero(bodegaId)).toHaveLength(1);
  });

  it('en cero no sale en el conteo ni en las existencias, aunque se pidan en cero', async () => {
    const { bodegaId, articuloId } = await splitCon('2');
    await marcar(articuloId, false);
    expect((await sacar(bodegaId, articuloId, '2')).estado).toBe(201);

    const conteo = await lineasDelConteo(bodegaId);
    const agregado = await contar(propietario(), conteo.id, { articuloId, contado: '1' });

    expect(conteo.lineas).toEqual([]);
    expect(await enCero(bodegaId)).toEqual([]);
    expect(agregado.cuerpo.error.codigo).toBe('articulo_sin_existencia');
  });

  it('al volver a llevarla entra como antes, y cada cambio queda en la auditoría', async () => {
    const { bodegaId, articuloId } = await splitCon('1');
    await marcar(articuloId, false);

    expect(await marcar(articuloId, false)).toEqual({ cambio: false });
    await marcar(articuloId, true);

    expect((await entrar(bodegaId, articuloId, '1')).estado).toBe(201);
    const auditoria = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'inventarios.articulos' and registro_id = $1 order by creado_en`,
      [articuloId],
    );
    expect(auditoria.map((fila) => fila.accion)).toEqual(['inactivar', 'reactivar']);
  });
});
