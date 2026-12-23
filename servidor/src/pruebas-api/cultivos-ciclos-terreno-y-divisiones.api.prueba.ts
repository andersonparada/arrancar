import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_PARCELAS, cuerpoDeMedicion, cuerpoDeParcela } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CICLOS as RUTA,
  armarEscenarioDeSiembras,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let contador = 0;

const usuario = () => escenario.cuenta.propietario;

/** Una parcela de `manzanas` útiles, con uso de cultivo, sola o como división de otra. */
async function parcela(manzanas: string, madreId: string | null = null): Promise<string> {
  const codigo = `TD-${(contador += 1)}`;
  const cambios = { codigo, nombre: codigo, parcelaMadreId: madreId };
  const creada = await usuario().post(RUTA_DE_PARCELAS, cuerpoDeParcela(escenario, cambios));
  expect(creada.estado).toBe(201);
  const id = creada.cuerpo.id as string;
  const medida = cuerpoDeMedicion({ cantidadOriginal: manzanas, cantidadUtil: manzanas });
  expect((await usuario().post(`${RUTA_DE_PARCELAS}/${id}/mediciones`, medida)).estado).toBe(201);
  const uso = { uso: 'cultivo_anual', desde: '2026-01-01' };
  expect((await usuario().post(`${RUTA_DE_PARCELAS}/${id}/usos`, uso)).estado).toBe(201);
  return id;
}

/** Un terreno de 100 manzanas con una sección. */
async function terrenoConSeccion(manzanasDeSeccion: string) {
  const terrenoId = await parcela('100');
  return { terrenoId, seccionId: await parcela(manzanasDeSeccion, terrenoId) };
}

const sembrado = (parcelaId: string, cantidad: string) => [{ parcelaId, cantidad, unidad: 'manzana' }];

const sembrar = (parcelaId: string, cantidad: string) =>
  usuario().post(
    RUTA,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `TDC-${(contador += 1)}`, parcelas: sembrado(parcelaId, cantidad) }),
  );

const editar = (cicloId: string, parcelaId: string, cambios: { cantidad: string; nombre?: string }) => {
  const {
    codigo: _c,
    clase: _k,
    localidadId: _l,
    cultivoId: _u,
    ...resto
  } = cuerpoDeCiclo(escenario, parcelaId, { parcelas: sembrado(parcelaId, cambios.cantidad) });
  return usuario().put(`${RUTA}/${cicloId}`, { ...resto, nombre: cambios.nombre ?? 'Maíz' });
};

/** Pone en la base el área que antes de compartir la superficie se podía sembrar dos veces. */
const fijarArea = (cicloId: string, veces: number) =>
  comoPropietario(
    'update cultivos.parcelas_de_ciclos set area_sembrada_m_2 = area_sembrada_m_2 * $2 where ciclo_id = $1',
    [cicloId, veces],
  );

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioterrenos');
});

describe('un terreno y sus divisiones comparten la superficie sembrada', () => {
  it('lo sembrado en el terreno y en la sección no pasa de lo que mide el terreno', async () => {
    const { terrenoId, seccionId } = await terrenoConSeccion('20');
    expect((await sembrar(terrenoId, '90')).estado).toBe(201);

    const demasiado = await sembrar(seccionId, '15');
    const justo = await sembrar(seccionId, '10');

    expect(demasiado.estado).toBe(422);
    expect(demasiado.cuerpo.error.codigo).toBe('area_sembrada_mayor_que_util');
    expect(demasiado.cuerpo.error.mensaje).toContain('tendría 105 mz sembradas entre todas sus divisiones');
    expect(justo.estado).toBe(201);
  });

  it('también al revés: primero la sección y después el terreno', async () => {
    const { terrenoId, seccionId } = await terrenoConSeccion('20');
    expect((await sembrar(seccionId, '15')).estado).toBe(201);

    expect((await sembrar(terrenoId, '90')).estado).toBe(422);
    expect((await sembrar(terrenoId, '85')).estado).toBe(201);
  });

  it('dos siembras a la vez en el terreno y en su sección: entra una sola', async () => {
    const terrenos = [];
    for (let i = 0; i < 4; i += 1) terrenos.push(await terrenoConSeccion('50'));

    for (const { terrenoId, seccionId } of terrenos) {
      const respuestas = await Promise.all([sembrar(terrenoId, '60'), sembrar(seccionId, '50')]);

      expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    }
  });

  it('dos siembras a la vez en dos secciones que juntas no caben en el terreno: entra una sola', async () => {
    const { terrenoId, seccionId } = await terrenoConSeccion('60');
    const otraId = await parcela('60', terrenoId);

    const respuestas = await Promise.all([sembrar(seccionId, '60'), sembrar(otraId, '60')]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
  });

  it('bajar la medida del terreno revisa lo sembrado en sus secciones', async () => {
    const { terrenoId, seccionId } = await terrenoConSeccion('50');
    await sembrar(seccionId, '50');
    await sembrar(terrenoId, '30');
    const medir = (manzanas: string) =>
      usuario().post(
        `${RUTA_DE_PARCELAS}/${terrenoId}/mediciones`,
        cuerpoDeMedicion({ vigenteDesde: '2026-02-01', cantidadOriginal: manzanas, cantidadUtil: manzanas }),
      );

    const corta = await medir('70');

    expect(corta.cuerpo.error.codigo).toBe('area_sembrada_mayor_que_util');
    expect(corta.cuerpo.error.mensaje).toContain('tiene 80 mz sembradas entre todas sus divisiones');
    expect((await medir('80')).estado).toBe(201);
  });
});

describe('lo que ya estaba sembrado dos veces', () => {
  it('la ficha lo avisa y se edita sin subir el área, pero no subiéndola', async () => {
    const { terrenoId, seccionId } = await terrenoConSeccion('20');
    const delTerreno = await sembrar(terrenoId, '45');
    await sembrar(seccionId, '15');
    const id = delTerreno.cuerpo.id as string;
    expect((await usuario().get(`${RUTA}/${id}`)).cuerpo).not.toHaveProperty('avisos');
    await fijarArea(id, 2);

    const ficha = await usuario().get(`${RUTA}/${id}`);
    const igual = await editar(id, terrenoId, { cantidad: '90', nombre: 'Corregido' });
    const mas = await editar(id, terrenoId, { cantidad: '91' });

    expect(ficha.cuerpo.avisos).toMatchObject([{ codigo: 'tierra_sembrada_dos_veces' }]);
    expect(ficha.cuerpo.avisos[0].mensaje).toMatch(/sembrada dos veces: en TD-\d+ y en TD-\d+\. Revise las áreas\./);
    expect(igual.estado).toBe(200);
    expect(mas.cuerpo.error.codigo).toBe('area_sembrada_mayor_que_util');
  });
});

describe('quien no divide sus parcelas', () => {
  it('conserva el mismo error y su ficha sin avisos', async () => {
    const sola = await parcela('10');
    const primera = await sembrar(sola, '8');

    const segunda = await sembrar(sola, '3');

    expect(segunda.cuerpo.error.mensaje).toMatch(/^El área sembrada en la parcela TD-\d+ \(\d+\.\d\d m²\) pasa de/);
    expect((await usuario().get(`${RUTA}/${primera.cuerpo.id}`)).cuerpo).not.toHaveProperty('avisos');
  });
});
