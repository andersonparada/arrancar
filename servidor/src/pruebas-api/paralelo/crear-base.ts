import pg from 'pg';

/**
 * Crea una base de pruebas (vacía o clonada de `plantilla`), a la que se conecta la aplicación pero en la que no crea
 * objetos temporales: un clon no hereda los privilegios de la base de su plantilla.
 */
export async function crearBase(conexion: pg.Client, base: string, plantilla?: string): Promise<void> {
  const nombre = pg.escapeIdentifier(base);
  const clon = plantilla ? ` template ${pg.escapeIdentifier(plantilla)}` : '';
  await conexion.query(`create database ${nombre} owner arrancar${clon}`);
  await conexion.query(`grant connect on database ${nombre} to arrancar_app`);
  await conexion.query(`revoke temporary on database ${nombre} from public`);
}
