import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const PENDIENTES = '/api/ganaderia/reproduccion/pendientes';
const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const nuevaVaca = async (): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, {
    arete: `PE${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'leche',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2025-01-01',
    localidadId,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const servir = (hembraId: string, fecha: string) =>
  cuenta.propietario.post('/api/ganaderia/servicios', {
    hembraId,
    fecha,
    tipo: 'monta_natural',
    toroExterno: 'Toro del vecino',
  });

const palpar = (hembraId: string, fecha: string) =>
  cuenta.propietario.post('/api/ganaderia/diagnosticos', {
    hembraId,
    fecha,
    metodo: 'palpacion',
    resultado: 'prenada',
    diasDeGestacion: 30,
  });

const parir = (madreId: string, fecha: string) =>
  cuenta.propietario.post('/api/ganaderia/partos', {
    madreId,
    fecha,
    tipo: 'normal',
    crias: [{ sexo: 'hembra', arete: `PC${++contador}` }],
  });

const ids = (lista: { animalId: string }[]) => lista.map((p) => p.animalId);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Pendientes', usuario: 'propietariopendrep', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena pend', usuario: 'propietarioajenapend', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'PEN-1');
});

describe('pendientes de la reproducción por API', () => {
  it('lista por palpar, por secar y próximos partos del hato', async () => {
    const servida = await nuevaVaca();
    await servir(servida, '2026-01-10');
    const reciente = await nuevaVaca();
    const hoy = hoyEnGuatemala();
    await servir(reciente, hoy);
    const lactante = await nuevaVaca();
    expect((await parir(lactante, '2025-06-01')).estado).toBe(201);
    await servir(lactante, '2026-04-01');
    expect((await palpar(lactante, '2026-05-01')).estado).toBe(201);

    const { estado, cuerpo } = await cuenta.propietario.get(PENDIENTES);

    expect(estado).toBe(200);
    expect(ids(cuerpo.porPalpar)).toContain(servida);
    expect(ids(cuerpo.porPalpar)).not.toContain(reciente);
    expect(ids(cuerpo.porSecar)).toEqual([lactante]);
    expect(ids(cuerpo.proximosPartos)).toEqual([lactante]);
    expect(cuerpo.porSecar[0].fechaIndicada < cuerpo.proximosPartos[0].fechaIndicada).toBe(true);
  });

  it('lista por destetar las crías a las que ya toca, con los días de su especie', async () => {
    const nueva = (nacio: string, sexo: 'hembra' | 'macho', categoria: string) =>
      cuenta.propietario.post(ANIMALES, {
        arete: `DE${++contador}`,
        especie: 'bovino',
        sexo,
        proposito: 'engorde',
        categoria,
        fechaDeNacimiento: nacio,
        fechaDeAlta: nacio,
        localidadId,
        fierroAjeno: 'Fierro X',
      });
    const hace2Dias = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    const grande = await nueva('2025-01-01', 'macho', 'ternero');
    const chica = await nueva(hace2Dias, 'hembra', 'ternera');
    const destetado = await nueva('2025-01-01', 'macho', 'destete_macho');

    for (const c of [grande, chica, destetado]) expect(c.cuerpo.error ?? c.estado).toBe(201);
    const { cuerpo } = await cuenta.propietario.get(PENDIENTES);

    expect(ids(cuerpo.porDestetar)).toContain(grande.cuerpo.animal.id);
    expect(ids(cuerpo.porDestetar)).not.toContain(chica.cuerpo.animal.id);
    expect(ids(cuerpo.porDestetar)).not.toContain(destetado.cuerpo.animal.id);
    const fila = cuerpo.porDestetar.find((p: { animalId: string }) => p.animalId === grande.cuerpo.animal.id);
    expect(fila).toMatchObject({ fechaIndicada: '2025-08-29', nombre: null, madreArete: null });
  });

  it('la otra cuenta no ve esas hembras y sin permiso de ver no entra', async () => {
    const vaca = await nuevaVaca();
    await servir(vaca, '2026-01-10');
    const ajena = await otraCuenta.propietario.get(PENDIENTES);
    const sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'SinReproduccion',
      apellidos: 'Pendientes',
      permisos: ['ganaderia.animales.ver'],
    });

    expect(ajena.estado).toBe(200);
    expect(ajena.cuerpo).toMatchObject({ porPalpar: [], porSecar: [], proximosPartos: [], porDestetar: [] });
    expect((await sinPermiso.get(PENDIENTES)).estado).toBe(403);
  });
});
