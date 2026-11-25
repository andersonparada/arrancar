import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';

const entorno = usarEntornoApi();
const RUTA_DE_USOS = '/api/parcelas/usos';
let cuenta: CuentaDePrueba;
let base: { localidadId: string; tipoId: string };
let contador = 0;

const crear = async (): Promise<string> => {
  contador += 1;
  const creada = await cuenta.propietario.post(
    RUTA,
    cuerpoDeParcela(base, { codigo: `UT-${contador}`, nombre: `Tabla de usos ${contador}` }),
  );
  return creada.cuerpo.id as string;
};

/** Inserta con el dueño de la base (sin pasar por el dominio) para que solo respondan las restricciones de la tabla. */
async function insertar(parcelaId: string, cambios: Record<string, unknown>): Promise<void> {
  const columnas = {
    empresa_id: cuenta.empresaId,
    parcela_id: parcelaId,
    uso: 'pastoreo',
    desde: '2026-01-01',
    ...cambios,
  };
  const nombres = Object.keys(columnas);
  await comoPropietario(
    `insert into parcelas.usos (${nombres.join(', ')}) values (${nombres.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(columnas),
  );
}

const periodosDe = (parcelaId: string) =>
  comoPropietario<{ uso: string; desde: string; hasta: string | null }>(
    "select uso, to_char(desde, 'YYYY-MM-DD') as desde, to_char(hasta, 'YYYY-MM-DD') as hasta from parcelas.usos where parcela_id = $1 order by desde",
    [parcelaId],
  );

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Tablas de usos',
    usuario: 'propietariotablasusos',
    modulos: ['terceros', 'parcelas'],
  });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'UT-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
});

describe('restricciones de parcelas.usos', () => {
  it('la exclusión impide traslapes (extremos incluidos) pero deja períodos contiguos', async () => {
    const id = await crear();
    await insertar(id, { desde: '2026-01-01', hasta: '2026-03-31' });

    await expect(insertar(id, { desde: '2026-03-31', hasta: '2026-04-30' })).rejects.toThrow('usos_sin_traslape');
    await expect(insertar(id, { desde: '2025-01-01' })).rejects.toThrow('usos_sin_traslape');
    await insertar(id, { desde: '2026-04-01', hasta: '2026-06-30' });
    await insertar(id, { desde: '2026-07-01' });
    await expect(insertar(id, { desde: '2030-01-01', hasta: '2030-02-01' })).rejects.toThrow('usos_sin_traslape');
    expect(await periodosDe(id)).toHaveLength(3);
  });

  it('dos parcelas distintas pueden tener el mismo período', async () => {
    await insertar(await crear(), {});
    await insertar(await crear(), {});
  });

  it('el uso va en la lista, «otro» con detalle y las fechas en orden', async () => {
    const id = await crear();

    await expect(insertar(id, { uso: 'volcan' })).rejects.toThrow('usos_uso_valido');
    await expect(insertar(id, { uso: 'otro' })).rejects.toThrow('usos_otro_con_detalle');
    await expect(insertar(id, { hasta: '2025-12-31' })).rejects.toThrow('usos_fechas_ordenadas');
    await expect(insertar(id, { detalle: '  ' })).rejects.toThrow('usos_detalle_valido');
    await expect(insertar(id, { licencia_inab: 'x'.repeat(61) })).rejects.toThrow('usos_licencia_valida');
  });

  it('un uso necesita una parcela de la misma empresa que exista', async () => {
    await expect(insertar('00000000-0000-4000-8000-000000000000', {})).rejects.toThrow('usos_parcela_fk');
  });
});

describe('dos aperturas a la vez', () => {
  it('con el mismo inicio, una gana y la otra recibe el traslape', async () => {
    const id = await crear();
    await cuenta.propietario.post(`${RUTA}/${id}/usos`, { uso: 'pastoreo', desde: '2026-01-01' });

    const respuestas = await Promise.all([
      cuenta.propietario.post(`${RUTA}/${id}/usos`, { uso: 'bosque', desde: '2026-02-01' }),
      cuenta.propietario.post(`${RUTA}/${id}/usos`, { uso: 'cultivo_anual', desde: '2026-02-01' }),
    ]);

    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 422]);
    expect(respuestas.find(({ estado }) => estado === 422)?.cuerpo.error.codigo).toBe('usos_traslapados');
    const periodos = await periodosDe(id);
    expect(periodos).toHaveLength(2);
    expect(periodos.filter(({ hasta }) => hasta === null)).toHaveLength(1);
  });

  it('con inicios distintos nunca queda más de un vigente ni un traslape', async () => {
    const id = await crear();
    await cuenta.propietario.post(`${RUTA}/${id}/usos`, { uso: 'pastoreo', desde: '2026-01-01' });

    const respuestas = await Promise.all(
      ['2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01'].map((desde) =>
        cuenta.propietario.post(`${RUTA}/${id}/usos`, { uso: 'sin_uso', desde }),
      ),
    );

    const periodos = await periodosDe(id);
    expect(respuestas.every(({ estado }) => estado === 201 || estado === 422)).toBe(true);
    expect(respuestas.some(({ estado }) => estado === 201)).toBe(true);
    expect(periodos.filter(({ hasta }) => hasta === null)).toHaveLength(1);
    periodos.slice(1).forEach(({ desde }, i) => {
      const hastaAnterior = periodos[i]!.hasta;
      expect(hastaAnterior !== null && hastaAnterior < desde).toBe(true);
    });
  });
});

describe('Excel de usos históricos', () => {
  const fila = (codigo: string, extra: Record<string, unknown>) => ({ 'Código de la parcela': codigo, ...extra });

  it('importa períodos del pasado y el vigente; el ensayo no guarda', async () => {
    const id = await crear();
    const codigo = `UT-${contador}`;
    const libro = await libroConFilas(cuenta.propietario, RUTA_DE_USOS, [
      fila(codigo, { Uso: 'Bosque', Desde: '01/01/2015', Hasta: '31/12/2019' }),
      fila(codigo, { Uso: 'Pastoreo', Desde: '01/01/2020', Hasta: '31/12/2024' }),
      fila(codigo, { Uso: 'Otro (escriba el detalle)', Detalle: 'Café', Desde: '01/01/2025' }),
    ]);

    const ensayo = await importarExcel(cuenta.propietario, RUTA_DE_USOS, { contenido: libro, ensayo: true });
    const durante = await periodosDe(id);
    const real = await importarExcel(cuenta.propietario, RUTA_DE_USOS, { contenido: libro, ensayo: false });

    expect(ensayo.cuerpo).toMatchObject({ guardado: false });
    expect(durante).toEqual([]);
    expect(real.cuerpo).toMatchObject({ guardado: true });
    expect((await periodosDe(id)).map(({ uso, desde, hasta }) => [uso, desde, hasta])).toEqual([
      ['bosque', '2015-01-01', '2019-12-31'],
      ['pastoreo', '2020-01-01', '2024-12-31'],
      ['otro', '2025-01-01', null],
    ]);
  });

  it('una parcela inexistente o un período traslapado se informan por fila y nada se guarda', async () => {
    const id = await crear();
    const codigo = `UT-${contador}`;
    const libro = await libroConFilas(cuenta.propietario, RUTA_DE_USOS, [
      fila(codigo, { Uso: 'Bosque', Desde: '01/01/2010', Hasta: '31/12/2012' }),
      fila('NOEXISTE', { Uso: 'Bosque', Desde: '01/01/2010' }),
      fila(codigo, { Uso: 'Pastoreo', Desde: '01/06/2011', Hasta: '31/12/2013' }),
    ]);

    const real = await importarExcel(cuenta.propietario, RUTA_DE_USOS, { contenido: libro, ensayo: false });

    expect(real.cuerpo).toMatchObject({ guardado: false });
    expect(JSON.stringify(real.cuerpo)).toContain('NOEXISTE');
    expect(await periodosDe(id)).toEqual([]);
  });
});
