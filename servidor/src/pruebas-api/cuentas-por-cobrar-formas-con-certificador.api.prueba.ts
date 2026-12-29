import { beforeAll, describe, expect, it } from 'vitest';
import { fincaDePractica, type FincaDePractica } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/formas-con-certificador';
const FORMAS = '/api/cuentas-por-cobrar/formas';
const PRODUCTOS = '/api/cuentas-por-cobrar/productos';
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar'];
const entorno = usarEntornoApi();
let finca: FincaDePractica;
let localidadId: string;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Factura del mostrador',
  conexionId: finca.conexionId,
  tipoDte: 'FACT',
  localidadId,
  ...cambios,
});

async function crearLocalidad(empresaId: string): Promise<string> {
  const [tipo] = await comoPropietario<{ id: string }>(
    `insert into empresas.tipos_de_localidad (empresa_id, nombre) values ($1, 'Sede') returning id`,
    [empresaId],
  );
  const [localidad] = await comoPropietario<{ id: string }>(
    `insert into empresas.localidades (empresa_id, tipo_id, codigo, nombre) values ($1, $2, 'S1', 'Central') returning id`,
    [empresaId, tipo!.id],
  );
  return localidad!.id;
}

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'duenoformafel', nit: '1234567-9', modulos: MODULOS });
  localidadId = await crearLocalidad(finca.empresaId);
});

describe('formas de venta con certificador', () => {
  it('se crea y se inactiva sin numeración, y no aparece entre las formas del mostrador', async () => {
    const creada = await finca.propietario.post(RUTA, datos());
    const id: string = creada.cuerpo.id;
    const lista = await finca.propietario.get(RUTA);
    const delMostrador = (await finca.propietario.get(FORMAS)).cuerpo as { id: string }[];
    const inactiva = await finca.propietario.put(`${RUTA}/${id}/estado`, { activa: false });
    const numeraciones = await comoPropietario(
      'select id from cuentas_por_cobrar.numeraciones_de_control where forma_id = $1',
      [id],
    );

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(lista.cuerpo).toEqual([creada.cuerpo]);
    expect(delMostrador.map((forma) => forma.id)).not.toContain(id);
    expect((await finca.propietario.get(`${FORMAS}/${id}`)).estado).toBe(404);
    expect(inactiva.cuerpo.activa).toBe(false);
    expect(numeraciones).toEqual([]);
  });

  it('no admite el recibo ni una conexión que no existe', async () => {
    const recibo = await finca.propietario.post(RUTA, datos({ nombre: 'Recibo', tipoDte: 'RECI' }));
    const ajena = await finca.propietario.post(
      RUTA,
      datos({ nombre: 'Ajena', conexionId: '00000000-0000-4000-8000-000000000000' }),
    );

    expect(recibo.estado).toBe(400);
    expect(ajena.cuerpo.error.codigo).toBe('forma_invalida');
  });

  it('no guarda un usuario de otra cuenta', async () => {
    await darDeAltaCuenta(entorno, { nombre: 'Vecina', usuario: 'duenovecinaforma', modulos: MODULOS });
    const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      'duenovecinaforma',
    ]);
    const creada = await finca.propietario.post(
      RUTA,
      datos({ nombre: 'Con ajeno', aplicaATodosLosUsuarios: false, usuarios: [usuario!.id] }),
    );

    expect(creada.cuerpo.error?.codigo, JSON.stringify(creada.cuerpo)).toBe('forma_invalida');
  });

  it('sin Factura electrónica no existe', async () => {
    const otra = await darDeAltaCuenta(entorno, { nombre: 'Portal', usuario: 'duenoportalforma', modulos: MODULOS });

    expect((await otra.propietario.get(RUTA)).estado).toBe(404);
    const catalogo = await otra.propietario.get('/api/cuentas-por-cobrar/mostrador');
    expect(catalogo.cuerpo.formas.filter((una: { certificador?: boolean }) => una.certificador)).toEqual([]);
    expect((await otra.propietario.get(`${PRODUCTOS}/escenarios-de-exencion`)).cuerpo).toEqual([]);
  });

  it('el producto exento guarda la base legal y lo gravado no la admite', async () => {
    const producto = { nombre: 'Flete exento', tipo: 'servicio', precio: '10.00', claseFiscal: 'exenta' };
    const exento = await finca.propietario.post(PRODUCTOS, { ...producto, escenarioDeExencion: 5 });
    const sinEnviarla = await finca.propietario.put(`${PRODUCTOS}/${exento.cuerpo.id}`, producto);
    const gravado = await finca.propietario.post(PRODUCTOS, {
      ...producto,
      nombre: 'Flete',
      claseFiscal: 'gravada',
      escenarioDeExencion: 5,
    });

    expect(exento.cuerpo.escenarioDeExencion, JSON.stringify(exento.cuerpo)).toBe(5);
    expect(sinEnviarla.cuerpo.escenarioDeExencion).toBe(5);
    expect(gravado.estado).toBe(400);
  });
});
