import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const CARPETA = new URL('../modulos/libro-de-compras/migraciones/', import.meta.url);
const PERMISO = 'libro-de-compras.pagos.aclarar';
const entorno = usarEntornoApi();

function sentenciasDelPermiso(): string[] {
  const archivo = readdirSync(CARPETA).find((nombre) => nombre.includes('lc_dp_permiso_aclarar'))!;
  return readFileSync(new URL(archivo, CARPETA), 'utf8').split('--> statement-breakpoint');
}

describe('migración de LC-DP-11: permiso de aclarar un pago', () => {
  it('lo recibe quien podía corregir, por rol y directo, y nadie más; correrla dos veces no repite', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Migra aclarar',
      usuario: 'propietariomigraaclarar',
      modulos: ['terceros', 'libro-de-compras'],
    });
    const usuario = async (nombres: string, permiso: string) => {
      const datos = { nombres, apellidos: 'Pagos', permisos: [permiso] };
      const cliente = await crearUsuarioConPermisos(entorno, cuenta, datos);
      return (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
    };
    const corrige = await usuario('Corrige', 'libro-de-compras.pagos.corregir');
    const lee = await usuario('Lee', 'libro-de-compras.documentos.ver');
    for (const [id, permiso] of [
      [corrige, 'libro-de-compras.pagos.corregir'],
      [lee, 'libro-de-compras.documentos.ver'],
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
    expect(roles).toEqual([{ nombre: 'Rol de Corrige' }]);
    expect(directos).toEqual([{ usuario_id: corrige }]);
  });
});
