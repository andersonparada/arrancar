/**
 * MOD-VIS-2: sin Ganadería, lo del silo y el forraje se siembra inactivo y se activa una sola vez al encenderla; sin
 * Ventas y cobros ni Activos fijos no se ofrece lo que los necesita.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BASE_DE_CULTIVOS as BASE,
  MODULOS_DE_CULTIVOS,
  listarCatalogo as listar,
  usarEntornoApi,
} from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  const modulos = MODULOS_DE_CULTIVOS;
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'SinGanado', usuario: 'csinganado', modulos });
});

const inactivos = async (ruta: string) =>
  (await listar(cuenta, ruta)).filter((registro) => !registro.activo).map((registro) => registro.nombre);

const tomarAviso = async () => (await cuenta.propietario.post(`${BASE}/catalogos/aviso-de-ganado`, {})).cuerpo;

describe('sin Ganadería', () => {
  it('el silo, el forraje y su labor y rubro quedan en el catálogo, inactivos', async () => {
    expect(await inactivos('destinos')).toEqual(['Forraje verde', 'Silo']);
    expect(await inactivos('tipos-de-labor')).toEqual(['Picado y ensilado']);
    expect(await inactivos('rubros')).toEqual(['Ensilado']);
    expect(await tomarAviso()).toEqual({ aviso: null });
  });

  it('no se ofrece pasar plantaciones a producción ni se nombra lo apagado en la rentabilidad', async () => {
    const { permisos } = (await cuenta.propietario.get('/api/sesion')).cuerpo;
    const reporte = await leerReporte('rentabilidad', cuenta.propietario);
    const claves = reporte.columnas.map((columna: { clave: string }) => columna.clave);

    expect(permisos).not.toContain('cultivos.plantaciones.iniciar-produccion');
    expect(permisos).toContain('cultivos.asignaciones.crear');
    expect(claves).not.toContain('ingresos');
    expect(claves).toContain('existenciaEstimada');
    expect(reporte.secciones.map((s: { clave: string }) => s.clave)).toContain('por-parcela');
  });
});

describe('al encender Ganadería', () => {
  beforeAll(async () => {
    const [silo] = (await listar(cuenta, 'destinos')).filter((destino) => destino.nombre === 'Silo');
    await cuenta.propietario.put(`${BASE}/destinos/${silo!.id}`, { nombre: 'Silo', activo: true });
    await cuenta.propietario.put(`${BASE}/destinos/${silo!.id}`, { nombre: 'Silo', activo: false });
    await comoPropietario("insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, 'ganaderia')", [
      cuenta.cuentaId,
    ]);
  });

  it('activa solo lo que nadie editó y lo avisa una vez', async () => {
    expect(await tomarAviso()).toEqual({ aviso: 'Se activó el destino Forraje verde' });
    expect(await tomarAviso()).toEqual({ aviso: null });
    expect(await inactivos('destinos')).toEqual(['Silo']);
    expect(await inactivos('tipos-de-labor')).toEqual([]);
    expect(await inactivos('rubros')).toEqual([]);
  });

  it('deja en la auditoría cada reactivación', async () => {
    const reactivados = await comoPropietario<{ recurso: string; nombre: string; activo: string }>(
      `select recurso, anterior->>'nombre' as nombre, anterior->>'activo' as activo from core.auditoria
       where accion = 'reactivar' and empresa_id = $1 and recurso like 'cultivos.%' and anterior->>'nombre' <> 'Silo'
       order by recurso`,
      [cuenta.empresaId],
    );

    expect(reactivados).toEqual([
      { recurso: 'cultivos.destinos', nombre: 'Forraje verde', activo: 'false' },
      { recurso: 'cultivos.rubros', nombre: 'Ensilado', activo: 'false' },
      { recurso: 'cultivos.tipos-de-labor', nombre: 'Picado y ensilado', activo: 'false' },
    ]);
  });
});
