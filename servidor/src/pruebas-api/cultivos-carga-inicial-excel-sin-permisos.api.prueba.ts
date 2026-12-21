/** Importar ciclos con costo al corte sin los permisos de la carga inicial (CU-9, S-3): el costo sin documento no se cuela por el Excel. */
import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { CORTE, RUTA_DE_CICLOS as RUTA, fijarInicio } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let sinCostos: ClienteApi;
let sinCarga: ClienteApi;

const filaDeCiclo = (codigo: string, parcela: string, cambios: Record<string, unknown> = {}) => ({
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
const conCosto = {
  'Fecha de corte del costo': CORTE,
  'Rubro del costo acumulado': 'Semilla',
  'Costo acumulado al corte': '800.00',
};
const existe = async (codigo: string) =>
  ((await propietario.get(RUTA)).cuerpo as Array<{ codigo: string }>).some((ciclo) => ciclo.codigo === codigo);
const importar = async (usuario: ClienteApi, filas: Array<Record<string, unknown>>, ensayo = false) =>
  importarExcel(usuario, RUTA, { contenido: await libroConFilas(usuario, RUTA, filas), ensayo });

/** Para leer la localidad y las parcelas que el Excel nombra, el usuario necesita el acceso a la localidad. */
async function darAccesoALaLocalidad(usuario: ClienteApi): Promise<void> {
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [e.localidadId],
  });
  expect(acceso.estado).toBe(200);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargaexcelsinpermisos');
  propietario = e.cuenta.propietario;
  await propietario.post('/api/cultivos/rubros', { nombre: 'Semilla', orden: 1, activo: true });
  for (const codigo of ['XP-1', 'XP-2', 'XP-3']) await crearParcelaSembrable(e, { codigo, uso: 'cultivo_anual' });
  await fijarInicio(e);
  const base = ['cultivos.ciclos.importar', 'cultivos.ciclos.crear', 'cultivos.ciclos.ver'];
  const nuevo = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Excel', permisos });
  sinCostos = await nuevo('Sincostosexcel', [...base, 'cultivos.ciclos.cargar-saldo-inicial']);
  sinCarga = await nuevo('Sincargaexcel', [...base, 'cultivos.costos.ver']);
  for (const usuario of [sinCostos, sinCarga]) await darAccesoALaLocalidad(usuario);
});

describe('importar ciclos con costo al corte sin permisos', () => {
  it.each([
    ['sin cultivos.costos.ver', () => sinCostos, 'XP-1'],
    ['sin cultivos.ciclos.cargar-saldo-inicial', () => sinCarga, 'XP-2'],
  ])('%s: no se guarda nada y cada fila con costo informa su error', async (_nombre, usuario, parcela) => {
    const codigo = `EXS-${parcela}`;
    const filas = [filaDeCiclo(codigo, parcela, conCosto), filaDeCiclo(`${codigo}B`, 'XP-3')];

    const ensayo = await importar(usuario(), filas, true);
    const real = await importar(usuario(), filas);

    expect(ensayo.cuerpo.errores.map((x: { fila: number }) => x.fila)).toEqual([2]);
    expect(real.cuerpo).toMatchObject({ guardado: false });
    expect(real.cuerpo.errores).toHaveLength(1);
    expect(await existe(codigo)).toBe(false);
    expect(await existe(`${codigo}B`)).toBe(false);
  });

  it('el mismo usuario sí importa ciclos sin costo', async () => {
    const real = await importar(sinCostos, [filaDeCiclo('EXS-LIBRE', 'XP-3')]);

    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, errores: [] });
    expect(await existe('EXS-LIBRE')).toBe(true);
  });

  it('quien tiene los dos permisos sí importa el costo', async () => {
    const real = await importar(propietario, [filaDeCiclo('EXS-CON', 'XP-1', conCosto)]);

    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, errores: [] });
  });
});
