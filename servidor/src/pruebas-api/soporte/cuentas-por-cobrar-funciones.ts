import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { CONTRASENA_DE_PRUEBA } from './escenarios.js';

export const RUTA_DE_FUNCIONES = '/api/cuentas-por-cobrar/funciones';
export const PERMISO_DE_FUNCIONES = 'cuentas-por-cobrar.funciones.configurar';
/** Con Bancos: la caja lo exige (2026-12-02). Sin él, fiar y la cartera funcionan igual. */
export const MODULOS_DE_VENTAS = ['terceros', 'cuentas-por-cobrar', 'bancos'];
export const MODULOS_DE_VENTAS_SIN_BANCOS = ['terceros', 'cuentas-por-cobrar'];

/** Lo que trae una empresa recién creada (VU-P1): la caja apagada y lo demás encendido. */
export const DE_FABRICA = { caja: false, credito: true, cartera: true, controlDeExistencias: true };

/** Lo que se manda para cambiar las funciones: de fábrica, con motivo y los cambios que se indiquen. */
export const cambio = (cambios: Record<string, unknown> = {}) => ({
  ...DE_FABRICA,
  motivo: 'Cambio de prueba',
  ...cambios,
});

/** Cambia columnas de la fila de funciones como dueño de la base: la aplicación no puede saltarse sus reglas. */
export const fijar = (empresaId: string, columnas: string) =>
  comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set ${columnas} where empresa_id = $1`, [empresaId]);

export const reiniciar = (empresaId: string) =>
  fijar(empresaId, 'caja = false, credito = true, cartera = true, control_de_existencias = true');

export const leerFila = async (empresaId: string) =>
  (
    await comoPropietario<{ caja: boolean; credito: boolean; cartera: boolean; control_de_existencias: boolean }>(
      'select caja, credito, cartera, control_de_existencias from cuentas_por_cobrar.funciones_de_empresa where empresa_id = $1',
      [empresaId],
    )
  )[0]!;

export const auditoriaDe = (recurso: string, empresaId: string) =>
  comoPropietario<{ accion: string; registro_id: string; anterior: any; motivo: string | null }>(
    'select accion, registro_id, anterior, motivo from core.auditoria where recurso = $1 and empresa_id = $2 order by creado_en',
    [recurso, empresaId],
  );

/**
 * Hace «viejos» a los usuarios de la empresa y sus cambios de acceso (40 días atrás): quien acaba de ser creado o de
 * recibir el permiso no sirve de segunda persona (§24.8-K), y las pruebas que sí quieren una la envejecen.
 */
export async function envejecerElAcceso(cuentaId: string, empresaId: string): Promise<void> {
  await comoPropietario(
    `update core.usuarios set creado_en = creado_en - interval '40 days'
       where id in (select usuario_id from core.empresa_usuarios where empresa_id = $1)`,
    [empresaId],
  );
  await comoPropietario("update core.auditoria set creado_en = creado_en - interval '40 days' where cuenta_id = $1", [
    cuentaId,
  ]);
}

export const CONTRASENA_PROPIA = 'la-suya-propia-456';

/**
 * Quien fue creado por el administrador no autoriza con la contraseña que este le puso (§24.8-K): cambia la suya,
 * vuelve a entrar y devuelve la contraseña nueva, con la que ya sirve de segunda persona.
 */
export async function adoptarSuContrasena(
  usuario: ClienteApi,
  actual: string = CONTRASENA_DE_PRUEBA,
): Promise<{ usuario: string; contrasena: string }> {
  const { id, usuario: nombre } = (await usuario.get('/api/sesion')).cuerpo.usuario;
  const cambio = await usuario.put(`/api/usuarios/${id}/contrasena`, {
    contrasena: CONTRASENA_PROPIA,
    contrasenaActual: actual,
  });
  if (cambio.estado !== 204) throw new Error(`No se pudo cambiar la contraseña: ${JSON.stringify(cambio.cuerpo)}`);
  await usuario.iniciarSesion(nombre, CONTRASENA_PROPIA);
  await usuario.get('/api/sesion');
  return { usuario: nombre, contrasena: CONTRASENA_PROPIA };
}
