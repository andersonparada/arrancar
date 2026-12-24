/** Ayudas para lanzar peticiones contra el fin del alta mientras su transacción está detenida (SOP-1c). */
import pg from 'pg';
import { expect } from 'vitest';
import { configuracion } from '../../configuracion.js';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { NUEVA, crearPorSoporte, estrenar, type Alta } from './fin-del-alta.js';
import { soporteEn } from './soporte-no-opera.js';

export interface Inventado {
  id: string;
  usuario: string;
  cliente: ClienteApi;
}

export async function inventar(entorno: EntornoApi, alta: Alta, apellidos: string): Promise<Inventado> {
  const creado = await crearPorSoporte(entorno, alta, apellidos);
  const soporte = await soporteEn(entorno, alta.empresaId);
  const rolIds = [await rolConAccesoTotal(alta)];
  const puesto = await soporte.put(`/api/usuarios/${creado.id}/permisos`, { rolIds, permisos: [] });
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(204);
  return { ...creado, cliente: await estrenar(entorno, creado.usuario) };
}

export async function rolConAccesoTotal({ cuentaId }: Alta): Promise<string> {
  const [rol] = await comoPropietario<{ id: string }>(
    'select id from core.roles where cuenta_id = $1 and acceso_total',
    [cuentaId],
  );
  return rol!.id;
}

/** Hasta que haya tantas transacciones de esta base esperando un candado. */
export async function esperarBloqueadas(cuantas: number): Promise<void> {
  for (let intento = 0; intento < 200; intento++) {
    const [fila] = await comoPropietario<{ n: number }>(
      `select count(*)::int as n from pg_stat_activity
        where datname = current_database() and wait_event_type = 'Lock'`,
      [],
    );
    if (fila!.n >= cuantas) return;
    await new Promise((listo) => setTimeout(listo, 50));
  }
  throw new Error(`No llegaron a esperar ${cuantas} transacciones.`);
}

/** Corre el trabajo con un candado puesto por otra conexión y lo suelta al final. */
export async function conCandado<T>(candado: string, trabajo: (soltar: () => Promise<void>) => Promise<T>): Promise<T> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(candado);
    return await trabajo(async () => void (await conexion.query('commit')));
  } finally {
    await conexion.end();
  }
}

export const cambiarLaPropia = (cliente: ClienteApi, contrasena: string, contrasenaActual: string) =>
  cliente.put('/api/sesion/contrasena', { contrasena, contrasenaActual });

export const estadoDeLaContrasena = (usuarioId: string) =>
  comoPropietario<{ debe_cambiar_contrasena: boolean; hash_contrasena: string }>(
    'select debe_cambiar_contrasena, hash_contrasena from core.usuarios where id = $1',
    [usuarioId],
  ).then((filas) => filas[0]!);

export const usuarioNuevo = (alta: Alta, apellidos: string, rolId: string) => ({
  nombres: 'Persona',
  apellidos,
  contrasena: NUEVA,
  empresaIds: [alta.empresaId],
  rolIds: [rolId],
});
