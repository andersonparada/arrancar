import { expect } from 'vitest';
import { plantillaDeFabrica } from '../../modulos/bancos/dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';

export const RUTA = '/api/bancos/plantillas-de-cheque';
export const RUTA_DE_CUENTA = '/api/bancos/formatos-de-cheque';

export const formatoBase = () => structuredClone(plantillaDeFabrica('cheque_suelto').formato);
export const formatoMovido = (xMm: number) => {
  const formato = formatoBase();
  formato.beneficiario.xMm = xMm;
  return formato;
};

/** Lo que usan las pruebas de las bases de cheque de soporte: claves únicas por corrida y limpieza de lo que crean. */
export function escenarioDePlantillas(entorno: EntornoApi) {
  const sufijo = Date.now().toString(36);
  const clave = (nombre: string) => `ic14_${nombre}_${sufijo}`;
  const nueva = (nombreDeClave: string, cambios: Record<string, unknown> = {}) => ({
    clave: clave(nombreDeClave),
    nombre: 'Base de prueba',
    descripcion: 'Una base para las pruebas de soporte.',
    formato: formatoBase(),
    ...cambios,
  });
  const publicacion = (basadaEn: number, xMm: number, cambios: Record<string, unknown> = {}) => ({
    basadaEn,
    nombre: 'Base de prueba',
    descripcion: 'Una base para las pruebas de soporte.',
    formato: formatoMovido(xMm),
    motivo: 'Se corrió el beneficiario.',
    ...cambios,
  });
  const crearBase = async (nombreDeClave: string, cambios: Record<string, unknown> = {}) => {
    const creada = await entorno.soporte.post(RUTA, nueva(nombreDeClave, cambios));
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    return clave(nombreDeClave);
  };
  /** Las tablas de la instalación persisten entre archivos: se borran las bases de prueba y toda versión sobre la 1. */
  const limpiar = async (): Promise<void> => {
    await comoPropietario(`delete from bancos.retiros_de_versiones_de_cheque where clave like 'ic14\\_%'`, []);
    await comoPropietario(
      `delete from bancos.versiones_de_plantillas_de_cheque where clave like 'ic14\\_%' or numero > 1`,
      [],
    );
    await comoPropietario(`delete from bancos.plantillas_de_cheque where clave like 'ic14\\_%'`, []);
  };
  const idDeSoporte = async (): Promise<string> =>
    (await comoPropietario<{ id: string }>('select id from core.usuarios where es_superacceso', []))[0]!.id;
  return { sufijo, clave, nueva, publicacion, crearBase, limpiar, idDeSoporte };
}
