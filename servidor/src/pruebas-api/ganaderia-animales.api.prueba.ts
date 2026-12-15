import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let otroEncargado: ClienteApi;
let localidadDelPropietario: string;
let localidadDelEncargado: string;
let contador = 0;

const animal = (localidadId: string, cambios: Record<string, unknown> = {}) => ({
  arete: `A${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  ...cambios,
});

const permisosDe = (acciones: string[]) => [
  ...acciones.map((accion) => `ganaderia.animales.${accion}`),
  'empresas.localidades.ver',
  'empresas.localidades.crear',
  'empresas.tipos-de-localidad.ver',
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Animales', usuario: 'propietarioanimales', modulos });
  const acciones = ['ver', 'crear', 'editar', 'eliminar'];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Deanimales',
    permisos: permisosDe(acciones),
  });
  otroEncargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Otro',
    apellidos: 'Encargadodeanimales',
    permisos: permisosDe(acciones),
  });
  localidadDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'ANI-1');
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'ANI-2');
});

describe('animales por API', () => {
  it('el alta abre su historia y deja las copias iguales a lo vigente', async () => {
    const alta = await cuenta.propietario.post(RUTA, animal(localidadDelPropietario, { fierroAjeno: 'Fierro X' }));
    const ficha = alta.cuerpo.animal;

    expect(alta.estado).toBe(201);
    expect(alta.cuerpo.avisos).toEqual([]);
    expect(ficha.categorias).toHaveLength(1);
    expect(ficha.categorias[0]).toMatchObject({ categoria: ficha.categoria, desde: '2026-09-01', hasta: null });
    expect(ficha.ubicaciones[0]).toMatchObject({ localidadId: localidadDelPropietario, hasta: null });
    expect(ficha.propiedades[0]).toMatchObject({ propiedad: 'propio', hasta: null });
    expect(ficha.fierros).toHaveLength(1);
    expect(ficha).toMatchObject({ origen: 'inventario_inicial', estado: 'en_hato', propiedad: 'propio' });
  });

  it('sin categoría la propone el dominio por la edad; sin edad pide elegirla', async () => {
    const propuesta = await cuenta.propietario.post(
      RUTA,
      animal(localidadDelPropietario, { categoria: null, fechaDeNacimiento: '2026-08-01' }),
    );
    const sinEdad = await cuenta.propietario.post(
      RUTA,
      animal(localidadDelPropietario, { categoria: null, fechaDeNacimiento: null }),
    );

    expect(propuesta.cuerpo.animal.categoria).toBe('ternera');
    expect(sinEdad.estado).toBe(400);
    expect(sinEdad.cuerpo.error.codigo).toBe('categoria_obligatoria');
  });

  it('el arete y el DIIO no se repiten en el hato y el mensaje no revela al otro animal', async () => {
    const primero = await cuenta.propietario.post(
      RUTA,
      animal(localidadDelPropietario, { arete: 'UNICO-1', diio: '123456789' }),
    );
    const mismoArete = await cuenta.propietario.post(RUTA, animal(localidadDelPropietario, { arete: 'unico-1' }));
    const mismoDiio = await cuenta.propietario.post(RUTA, animal(localidadDelPropietario, { diio: '123456789' }));

    expect(mismoArete.estado).toBe(409);
    expect(mismoDiio.estado).toBe(409);
    expect(JSON.stringify([mismoArete.cuerpo, mismoDiio.cuerpo])).not.toContain(primero.cuerpo.animal.id);
  });

  it('validaciones: sexo y categoría, especie, arete, castración y fecha futura', async () => {
    const malos = [
      animal(localidadDelPropietario, { categoria: 'toro' }),
      animal(localidadDelPropietario, { arete: null }),
      animal(localidadDelPropietario, { arete: 'a b' }),
      animal(localidadDelPropietario, { castrado: true }),
      animal(localidadDelPropietario, { fechaDeAlta: '2999-01-01' }),
      animal(localidadDelPropietario, { especie: 'dragon' }),
      animal(localidadDelPropietario, { propiedad: 'de_tercero' }),
    ];

    for (const cuerpo of malos) expect((await cuenta.propietario.post(RUTA, cuerpo)).estado).toBe(400);
  });

  it('corregir, cambiar la identificación, reclasificar y cambiar la propiedad llevan su rastro', async () => {
    const alta = await cuenta.propietario.post(RUTA, animal(localidadDelPropietario, { diio: '987654321' }));
    const { id } = alta.cuerpo.animal;

    const cambio = await cuenta.propietario.post(`${RUTA}/${id}/cambios-de-identificacion`, {
      campo: 'arete',
      nuevo: 'NUEVO-1',
      motivo: 'perdida',
      fecha: '2026-09-10',
    });
    const reclasificado = await cuenta.propietario.post(`${RUTA}/${id}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'leche',
      fecha: '2026-09-15',
    });
    const propiedad = await cuenta.propietario.post(`${RUTA}/${id}/cambios-de-propiedad`, {
      propiedad: 'en_sociedad',
      propietario: 'Socio',
      porcentajePropio: '60',
      fecha: '2026-09-20',
    });

    expect(cambio.cuerpo.arete).toBe('NUEVO-1');
    expect(cambio.cuerpo.cambiosDeIdentificacion[0]).toMatchObject({
      campo: 'arete',
      anterior: alta.cuerpo.animal.arete,
    });
    expect(reclasificado.cuerpo.categorias).toHaveLength(2);
    expect(reclasificado.cuerpo.proposito).toBe('leche');
    expect(propiedad.cuerpo.propiedades).toHaveLength(2);
    expect(propiedad.cuerpo).toMatchObject({ propiedad: 'en_sociedad', porcentajePropio: '60.00' });
  });

  it('no deja reclasificar con fecha anterior ni sin cambio', async () => {
    const { id } = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal;

    const antes = await cuenta.propietario.post(`${RUTA}/${id}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'leche',
      fecha: '2026-09-01',
    });
    const igual = await cuenta.propietario.post(`${RUTA}/${id}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'cria',
      fecha: '2026-09-05',
    });

    expect(antes.estado).toBe(400);
    expect(igual.estado).toBe(400);
  });

  it('editar un dato que fija la categoría deja auditoría de corrección', async () => {
    const { id } = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal;
    const edicion = { especie: 'bovino', sexo: 'hembra', categoria: 'vaca', fechaDeAlta: '2026-09-01' };

    const editado = await cuenta.propietario.put(`${RUTA}/${id}`, {
      ...edicion,
      fechaDeNacimiento: '2022-04-01',
      nombre: 'Lucera',
    });
    const filas = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'ganaderia.animales' and registro_id = $1",
      [id],
    );

    expect(editado.estado).toBe(200);
    expect(editado.cuerpo).toMatchObject({ nombre: 'Lucera', fechaDeNacimiento: '2022-04-01' });
    expect(filas.map((fila: { accion: string }) => fila.accion)).toContain('corregir');
  });

  it('se elimina solo si no tiene historia y deja la auditoría; con historia no', async () => {
    const limpio = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal.id;
    const conHistoria = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal.id;
    await cuenta.propietario.post(`${RUTA}/${conHistoria}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'leche',
      fecha: '2026-09-10',
    });

    const eliminado = await cuenta.propietario.delete(`${RUTA}/${limpio}`);
    const rechazado = await cuenta.propietario.delete(`${RUTA}/${conHistoria}`);
    const filas = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'ganaderia.animales' and registro_id = $1",
      [limpio],
    );

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${limpio}`)).estado).toBe(404);
    expect(rechazado.estado).toBe(422);
    expect(filas.map((fila: { accion: string }) => fila.accion)).toContain('eliminar');
  });

  it('el DIIO de un animal que ya salió del hato se puede reusar con aviso', async () => {
    const primero = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario, { diio: '555000111' }))).cuerpo
      .animal.id;
    const baja = { animalId: primero, fecha: '2026-09-02', tipo: 'robo', detalleDeCausa: 'Se lo llevaron de noche' };
    expect((await cuenta.propietario.post('/api/ganaderia/bajas', baja)).estado).toBe(201);

    const nuevo = await cuenta.propietario.post(RUTA, animal(localidadDelPropietario, { diio: '555000111' }));

    expect(nuevo.estado).toBe(201);
    expect(nuevo.cuerpo.avisos[0]).toMatchObject({ codigo: 'diio_ya_existio' });
    expect(nuevo.cuerpo.avisos[0].animalesAnteriores[0].id).toBe(primero);
  });

  it('el mismo animal no puede tener dos categorías en el mismo período (regla de la tabla)', async () => {
    const { id } = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal;

    await expect(
      comoPropietario(
        `insert into ganaderia.categorias_de_animales (empresa_id, animal_id, categoria, proposito, desde, motivo)
         values ('${cuenta.empresaId}', $1, 'vaca', 'cria', '2026-09-02', 'manual')`,
        [id],
      ),
    ).rejects.toThrow(/sin_traslape/);
  });
});

describe('animales: permisos y aislamiento por finca', () => {
  it('quien no tiene el permiso de la acción no puede hacerla', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lectorpermisos',
      apellidos: 'Veranimales',
      permisos: permisosDe(['ver']),
    });

    expect((await soloVer.post(RUTA, animal(localidadDelPropietario))).estado).toBe(403);
    expect((await soloVer.get(RUTA)).estado).toBe(200);
    expect((await soloVer.get(`${RUTA}/exportar`)).estado).toBe(403);
  });

  it('cada encargado solo ve y toca los animales de sus fincas', async () => {
    const propio = (await encargado.post(RUTA, animal(localidadDelEncargado))).cuerpo.animal.id;
    const ajeno = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal.id;

    const lista = (await encargado.get(RUTA)).cuerpo.map((a: { id: string }) => a.id);
    const alta = await encargado.post(RUTA, animal(localidadDelPropietario));

    expect(lista).toContain(propio);
    expect(lista).not.toContain(ajeno);
    expect((await encargado.get(`${RUTA}/${ajeno}`)).estado).toBe(404);
    expect((await otroEncargado.get(`${RUTA}/${propio}`)).estado).toBe(404);
    expect((await encargado.delete(`${RUTA}/${ajeno}`)).estado).toBe(404);
    expect(alta.estado).toBe(404);
  });

  it('las tablas de historial no dejan escribir con el animal de otra finca', async () => {
    const ajeno = (await cuenta.propietario.post(RUTA, animal(localidadDelPropietario))).cuerpo.animal.id;

    const reclasificar = await encargado.post(`${RUTA}/${ajeno}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'leche',
      fecha: '2026-09-20',
    });
    const fierro = await encargado.post(`${RUTA}/${ajeno}/fierros`, { fierroAjeno: 'X', fecha: '2026-09-20' });

    expect(reclasificar.estado).toBe(404);
    expect(fierro.estado).toBe(404);
  });
});
