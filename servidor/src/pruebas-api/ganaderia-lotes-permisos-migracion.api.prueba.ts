import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const MIGRACION = new URL('../modulos/ganaderia/migraciones/0032_gan_eb8_permisos_de_lotes.sql', import.meta.url);
const entorno = usarEntornoApi();

/** Corre a mano las instrucciones de datos de la migración, como en una base que ya tenía permisos. */
async function correrLaMigracion(): Promise<void> {
  const sql = readFileSync(MIGRACION, 'utf8');
  for (const sentencia of sql.slice(sql.indexOf('INSERT INTO')).split('--> statement-breakpoint'))
    await comoPropietario(sentencia, []);
}

describe('migración 0032: permisos de los lotes por cabezas', () => {
  it('quien daba de baja anota muertes y quien anulaba bajas anula movimientos, por rol y por usuario', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Migra lotes',
      usuario: 'duenomigralotes',
      modulos: ['terceros', 'parcelas', 'ganaderia'],
    });
    const nuevos = { nombres: 'Ana', apellidos: 'Bajas', permisos: ['ganaderia.bajas.crear'] };
    await crearUsuarioConPermisos(entorno, cuenta, nuevos);
    await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Beto',
      apellidos: 'Anula',
      permisos: ['ganaderia.bajas.anular'],
    });
    const [directo] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      cuenta.usuario,
    ]);
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      cuenta.cuentaId,
      directo!.id,
      'ganaderia.bajas.crear',
    ]);
    const roles = (permiso: string) =>
      comoPropietario<{ nombre: string }>(
        `select r.nombre from core.rol_permisos rp join core.roles r on r.id = rp.rol_id
         where rp.permiso = $1 and r.cuenta_id = $2`,
        [permiso, cuenta.cuentaId],
      );

    await correrLaMigracion();
    await correrLaMigracion();

    expect(await roles('ganaderia.muertes.crear')).toEqual([{ nombre: 'Rol de Ana' }]);
    expect(await roles('ganaderia.lotes.anular')).toEqual([{ nombre: 'Rol de Beto' }]);
    const directos = await comoPropietario<{ permiso: string }>(
      "select permiso from core.usuario_permisos where cuenta_id = $1 and permiso like 'ganaderia.%' order by 1",
      [cuenta.cuentaId],
    );
    expect(directos.map((fila) => fila.permiso)).toEqual(['ganaderia.bajas.crear', 'ganaderia.muertes.crear']);
  });
});
