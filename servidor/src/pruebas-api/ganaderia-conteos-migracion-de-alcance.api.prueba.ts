import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_CONTEOS as RUTA,
  abrirConteo,
  contarEnConteo,
  nuevoAnimalDeConteo,
  nuevoPotreroDeConteo,
  vacas,
} from './ganaderia-conteos.soporte.js';

const MIGRACION = new URL(
  '../modulos/ganaderia/migraciones/0026_gan12d_alcance_de_los_conteos_guardados.sql',
  import.meta.url,
);
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let tipoId: string;
let n = 0;

/** Una finca con un potrero contado (P1), otro que nadie contó (P2) y ganado sin potrero. */
async function fincaConGanado() {
  const codigo = `MIG-${++n}`;
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, codigo);
  const potrero = (sufijo: string) =>
    nuevoPotreroDeConteo(cuenta, { localidadId, tipoId, codigo: `${codigo}-${sufijo}` });
  const [contado, otro] = [await potrero('P1'), await potrero('P2')];
  const animal = (parcelaId?: string) => nuevoAnimalDeConteo(cuenta, localidadId, parcelaId ? { parcelaId } : {});
  const animales = {
    visto: await animal(contado),
    delContado: await animal(contado),
    delOtro: await animal(otro),
    sinPotrero: await animal(),
  };
  return { localidadId, potrero: contado, animales };
}

type Finca = Awaited<ReturnType<typeof fincaConGanado>>;

/** Abre un conteo de la finca con sus líneas y el animal visto. */
async function conteoConVisto(finca: Finca, alcance: 'finca' | 'potrero'): Promise<string> {
  const id = await abrirConteo(cuenta, finca.localidadId, { alcance });
  const corte = alcance === 'potrero' ? { parcelaId: finca.potrero } : {};
  expect((await contarEnConteo(cuenta.propietario, id, [vacas(1, corte)])).estado).toBe(200);
  const vistos = await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [finca.animales.visto] });
  expect(vistos.estado).toBe(200);
  return id;
}

async function cerrar(id: string) {
  const cerrado = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);
  expect(cerrado.estado).toBeLessThan(300);
  return cerrado.cuerpo;
}

const alcanceDe = async (id: string) => (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.alcance as string;

async function faltantesDe(id: string): Promise<string[]> {
  const respuesta = await cuenta.propietario.get(`${RUTA}/${id}/faltantes`);
  return (respuesta.cuerpo as { animalId: string }[]).map((f) => f.animalId).sort();
}

/** Las líneas guardadas, con lo contado y la foto del sistema, tal como están en la base. */
const lineasGuardadas = (conteoIds: string[]) =>
  comoPropietario('select * from ganaderia.lineas_de_conteo where conteo_id = any($1) order by id', [conteoIds]);

/** Deja los conteos como antes de GAN-12d (todos con el alcance por omisión) y corre el SQL de la migración. */
async function volverAlEstadoAnteriorYMigrar(): Promise<void> {
  await comoPropietario(`update ganaderia.conteos set alcance = 'finca'`, []);
  for (const instruccion of readFileSync(MIGRACION, 'utf8').split('--> statement-breakpoint')) {
    await comoPropietario(instruccion, []);
  }
}

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Migrados', usuario: 'propietarioalcance', modulos });
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
});

describe('migración que deduce el alcance de los conteos guardados', () => {
  it('lo deduce de las líneas sin tocar lo contado, la foto ni los faltantes de los cerrados', async () => {
    const [mixta, entera, abierta] = [await fincaConGanado(), await fincaConGanado(), await fincaConGanado()];
    const porPotrero = await conteoConVisto(mixta, 'potrero');
    await cerrar(porPotrero);
    // Antes de GAN-12d el cierre no agregaba la línea «Sin potrero» en 0.
    await comoPropietario('delete from ganaderia.lineas_de_conteo where conteo_id = $1 and parcela_id is null', [
      porPotrero,
    ]);
    const porFinca = await conteoConVisto(entera, 'finca');
    await cerrar(porFinca);
    const sinLineas = await abrirConteo(cuenta, abierta.localidadId);
    const sinCerrar = await conteoConVisto(abierta, 'potrero');
    const cerrados = [porPotrero, porFinca];
    const lineasAntes = await lineasGuardadas(cerrados);

    await volverAlEstadoAnteriorYMigrar();

    const alcances = await Promise.all([porPotrero, porFinca, sinLineas, sinCerrar].map(alcanceDe));
    expect(alcances).toEqual(['potrero', 'finca', 'finca', 'potrero']);
    expect(lineasAntes).toHaveLength(2);
    expect(await lineasGuardadas(cerrados)).toEqual(lineasAntes);
    expect(await faltantesDe(porPotrero)).toEqual([mixta.animales.delContado]);
    const { delContado, delOtro, sinPotrero } = entera.animales;
    expect(await faltantesDe(porFinca)).toEqual([delContado, delOtro, sinPotrero].sort());

    const cerrado = await cerrar(sinCerrar);

    const sinPotreroCerrado = cerrado.lineas.find((l: { parcelaId: string | null }) => l.parcelaId === null);
    expect(sinPotreroCerrado).toMatchObject({ cabezasContadas: 0, cabezasEnSistema: 1 });
  });
});
