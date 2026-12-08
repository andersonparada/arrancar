import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/formas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  return {
    nombre: `Mostrador ${contador}`,
    activa: true,
    tituloDelComprobante: 'Comprobante de venta',
    plantilla: 'ticket_80',
    admiteCredito: false,
    aplicaATodasLasCajas: true,
    aplicaATodosLosUsuarios: true,
    cajas: [],
    usuarios: [],
    prefijo: `M${contador}`,
    ...cambios,
  };
};

/** Para cambiar una forma no se escribe el prefijo: es de su numeración. */
const sinPrefijo = ({ prefijo, ...resto }: Record<string, unknown>) => resto;

beforeAll(async () => {
  const modulos = ['terceros', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Formas', usuario: 'propietarioformas', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Formas ajena', usuario: 'propietarioformasajena', modulos });
});

describe('formas de venta por API', () => {
  it('se registran con su numeración general, se listan, se cambian y se eliminan', async () => {
    const creada = await cuenta.propietario.post(RUTA, datos({ prefijo: 'MO' }));
    const id = creada.cuerpo.id;

    const cambiada = await cuenta.propietario.put(`${RUTA}/${id}`, sinPrefijo(datos({ nombre: 'Mostrador nuevo' })));
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo as { id: string }[];
    const eliminada = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo).toMatchObject({ clase: 'control', prefijo: 'MO' });
    expect(cambiada.cuerpo.nombre).toBe('Mostrador nuevo');
    expect(lista.map((forma) => forma.id)).toContain(id);
    expect(eliminada.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
  });

  it('el título sale de la lista cerrada y el nombre no puede parecer una factura', async () => {
    const titulo = await cuenta.propietario.post(RUTA, datos({ tituloDelComprobante: 'Factura' }));
    const nombre = await cuenta.propietario.post(RUTA, datos({ nombre: 'F4CTURA' }));
    const prefijo = await cuenta.propietario.post(RUTA, datos({ prefijo: 'FEL' }));

    expect(titulo.estado).toBe(400);
    expect(nombre.estado).toBe(400);
    expect(nombre.cuerpo.error.codigo).toBe('titulo_no_permitido');
    expect(prefijo.cuerpo.error.codigo).toBe('titulo_no_permitido');
  });

  it('el prefijo y el nombre repetidos se informan con su propio error', async () => {
    const primera = await cuenta.propietario.post(RUTA, datos({ prefijo: 'UNO' }));

    const mismoPrefijo = await cuenta.propietario.post(RUTA, datos({ prefijo: 'uno' }));
    const mismoNombre = await cuenta.propietario.post(RUTA, datos({ nombre: primera.cuerpo.nombre.toUpperCase() }));

    expect(mismoPrefijo.estado).toBe(409);
    expect(mismoPrefijo.cuerpo.error.codigo).toBe('prefijo_repetido');
    expect(mismoNombre.estado).toBe(409);
    expect(mismoNombre.cuerpo.error.detalles).toEqual({ campo: 'nombre' });
  });

  it('en una empresa inscrita, configurar una forma de control pide su permiso propio', async () => {
    const solo = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Crea',
      permisos: ['cuentas-por-cobrar.formas.ver', 'cuentas-por-cobrar.formas.crear'],
    });
    const configura = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Configura',
      apellidos: 'Control',
      permisos: [
        'cuentas-por-cobrar.formas.ver',
        'cuentas-por-cobrar.formas.crear',
        'cuentas-por-cobrar.formas.configurar-control',
      ],
    });
    const sinNit = await solo.post(RUTA, datos());
    await comoPropietario(`update core.empresas set nit = '12345679' where id = $1`, [cuenta.empresaId]);
    try {
      const sinPermiso = await solo.post(RUTA, datos());
      const conPermiso = await configura.post(RUTA, datos());

      expect(sinNit.estado).toBe(201);
      expect(sinPermiso.estado).toBe(403);
      expect(conPermiso.estado).toBe(201);
    } finally {
      await comoPropietario(`update core.empresas set nit = null where id = $1`, [cuenta.empresaId]);
    }
  });

  it('quedan en la auditoría la creación y los cambios, con el antes y el después', async () => {
    const creada = await cuenta.propietario.post(RUTA, datos());
    await cuenta.propietario.put(
      `${RUTA}/${creada.cuerpo.id}`,
      sinPrefijo(datos({ nombre: creada.cuerpo.nombre, admiteCredito: true })),
    );

    const entradas = await comoPropietario<{ accion: string; anterior: any }>(
      `select accion, anterior from core.auditoria where recurso = 'cuentas-por-cobrar.formas' and registro_id = $1 order by creado_en, id`,
      [creada.cuerpo.id],
    );

    expect(entradas.map((entrada) => entrada.accion)).toEqual(['configurar', 'configurar']);
    expect(entradas[1]!.anterior).toMatchObject({ antes: { admiteCredito: false }, despues: { admiteCredito: true } });
  });

  it('otra cuenta no las ve; sin permiso no se puede registrar, eliminar ni exportar', async () => {
    const ajena = await otraCuenta.propietario.post(RUTA, datos());
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lee formas',
      apellidos: 'Lectura',
      permisos: ['cuentas-por-cobrar.formas.ver'],
    });
    const propia = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajena.cuerpo.id}`)).estado).toBe(404);
    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.delete(`${RUTA}/${propia.cuerpo.id}`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
  });

  it('se exportan a Excel y no se importan', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(exportado.estado).toBe(200);
    expect((exportado.cuerpo as Buffer).subarray(0, 2).toString()).toBe('PK');
    expect((await cuenta.propietario.post(`${RUTA}/importar`, {})).estado).toBe(404);
  });
});
