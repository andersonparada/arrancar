import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let localidadDelPropietario: string;
let localidadDelEncargado: string;
let contador = 0;

const animal = (localidadId: string, cambios: Record<string, unknown> = {}) => ({
  arete: `C${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Correcciones', usuario: 'propietariocorreccion', modulos });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Decorreccion',
    permisos: [
      'ganaderia.animales.ver',
      'ganaderia.animales.editar',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  localidadDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'COR-1');
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'COR-2');
});

describe('animales: correcciones', () => {
  it('con historia posterior al alta no se corrige el sexo ni la especie', async () => {
    const { id } = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal;
    await cuenta.propietario.post(`${RUTA}/${id}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'leche',
      fecha: '2026-09-10',
    });
    const edicion = { especie: 'bovino', sexo: 'macho', categoria: 'toro', fechaDeAlta: '2026-09-01' };

    const corregido = await cuenta.propietario.put(`${RUTA}/${id}`, { ...edicion, fechaDeNacimiento: '2022-03-01' });

    expect(corregido.estado).toBe(422);
  });

  it('editar un animal con la madre en otra finca no vuelve a leer a la madre', async () => {
    const madre = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal.id;
    const hija = (await cuenta.propietario.post(RUTA, animal(localidadDelEncargado, { madreId: madre }))).cuerpo.animal;
    const cuerpo = {
      especie: 'bovino',
      sexo: 'hembra',
      categoria: 'vaca',
      fechaDeNacimiento: '2022-03-01',
      fechaDeAlta: '2026-09-01',
      madreId: madre,
      nombre: 'Hija',
    };

    const editada = await encargado.put(`${RUTA}/${hija.id}`, cuerpo);

    expect(editada.estado).toBe(200);
    expect(editada.cuerpo.nombre).toBe('Hija');
  });
});
