import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const MIGRACION = new URL('../modulos/cuentas-por-pagar/migraciones/0017_pago_con_tarjeta.sql', import.meta.url);
const entorno = usarEntornoApi();
const PERMISO = 'cuentas-por-pagar.pagos.pagar-con-tarjeta';

describe('migración 0016 de Cuentas por pagar: permiso de pagar con tarjeta', () => {
  it('lo reciben, por rol y por usuario, quienes emitían pagos, y correrla dos veces no repite nada', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Migra pagar con tarjeta',
      usuario: 'propietariomigratarjeta',
      modulos: MODULOS_DE_CUENTAS_POR_PAGAR,
    });
    await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Emite',
      apellidos: 'Pagos',
      permisos: ['cuentas-por-pagar.pagos.emitir'],
    });
    await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Mira',
      permisos: ['cuentas-por-pagar.documentos.ver'],
    });
    const [directo] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      cuenta.usuario,
    ]);
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      cuenta.cuentaId,
      directo!.id,
      'cuentas-por-pagar.pagos.emitir',
    ]);
    const roles = () =>
      comoPropietario<{ nombre: string }>(
        `select r.nombre from core.rol_permisos rp join core.roles r on r.id = rp.rol_id
         where rp.permiso = $1 and r.cuenta_id = $2`,
        [PERMISO, cuenta.cuentaId],
      );
    expect(await roles()).toEqual([]);

    const sql = readFileSync(MIGRACION, 'utf8');
    for (const sentencia of sql.slice(sql.indexOf('INSERT INTO')).split('--> statement-breakpoint')) {
      await comoPropietario(sentencia, []);
      await comoPropietario(sentencia, []);
    }

    expect(await roles()).toEqual([{ nombre: 'Rol de Emite' }]);
    expect(
      await comoPropietario<{ usuario_id: string }>(
        'select usuario_id from core.usuario_permisos where permiso = $1 and cuenta_id = $2',
        [PERMISO, cuenta.cuentaId],
      ),
    ).toEqual([{ usuario_id: directo!.id }]);
  });
});
