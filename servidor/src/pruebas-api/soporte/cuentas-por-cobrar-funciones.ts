import { comoPropietario } from './consultas-de-propietario.js';

export const RUTA_DE_FUNCIONES = '/api/cuentas-por-cobrar/funciones';
export const PERMISO_DE_FUNCIONES = 'cuentas-por-cobrar.funciones.configurar';
export const MODULOS_DE_VENTAS = ['terceros', 'cuentas-por-cobrar'];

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
