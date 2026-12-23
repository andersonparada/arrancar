import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const CARPETA = new URL('../modulos/inventarios/migraciones/', import.meta.url);
const PERMISO = 'inventarios.ajustes.facturar';
const entorno = usarEntornoApi();

/** Las dos sentencias de la migración que dan el permiso nuevo. */
function sentenciasDelPermiso(): string[] {
  const archivo = readdirSync(CARPETA).find((nombre) => nombre.includes('inv_sf_soporte'))!;
  return readFileSync(new URL(archivo, CARPETA), 'utf8')
    .split('--> statement-breakpoint')
    .filter((sentencia) => sentencia.includes(PERMISO));
}

describe('migración de INV-SF: permiso de facturar los faltantes', () => {
  it('lo recibe quien podía aprobar, por rol y directo, y nadie más; correrla dos veces no repite', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Migra facturar',
      usuario: 'propietariomigrafacturar',
      modulos: ['terceros', 'inventarios'],
    });
    const usuario = async (nombres: string, permiso: string) => {
      const datos = { nombres, apellidos: 'Ajustes', permisos: [permiso] };
      const cliente = await crearUsuarioConPermisos(entorno, cuenta, datos);
      return (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
    };
    const aprueba = await usuario('Aprueba', 'inventarios.ajustes.aprobar');
    const lee = await usuario('Lee', 'inventarios.ajustes.ver');
    for (const [id, permiso] of [
      [aprueba, 'inventarios.ajustes.aprobar'],
      [lee, 'inventarios.ajustes.ver'],
    ]) {
      await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
        cuenta.cuentaId,
        id,
        permiso,
      ]);
    }

    const sentencias = sentenciasDelPermiso();
    for (const sentencia of [...sentencias, ...sentencias]) await comoPropietario(sentencia, []);

    const roles = await comoPropietario<{ nombre: string }>(
      `select r.nombre from core.rol_permisos rp join core.roles r on r.id = rp.rol_id
       where rp.permiso = $1 and r.cuenta_id = $2 and r.nombre like 'Rol de %'`,
      [PERMISO, cuenta.cuentaId],
    );
    const directos = await comoPropietario<{ usuario_id: string }>(
      'select usuario_id from core.usuario_permisos where permiso = $1 and cuenta_id = $2',
      [PERMISO, cuenta.cuentaId],
    );
    expect(sentencias).toHaveLength(2);
    expect(roles).toEqual([{ nombre: 'Rol de Aprueba' }]);
    expect(directos).toEqual([{ usuario_id: aprueba }]);
  });
});
