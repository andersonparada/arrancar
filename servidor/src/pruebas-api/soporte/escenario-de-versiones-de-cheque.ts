import { expect } from 'vitest';
import { plantillaDeFabrica } from '../../modulos/bancos/dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';

export const RUTA_DE_SOPORTE = '/api/bancos/plantillas-de-cheque';
export const RUTA_DE_FORMATOS = '/api/bancos/formatos-de-cheque';
export const RUTA_DE_CHEQUERAS = '/api/bancos/chequeras';

/** El cheque suelto de fábrica, con el monto en letras a `holguraMm` del borde derecho (en la fábrica, 5 mm). */
export function formatoConHolgura(holguraMm = 5) {
  const formato = structuredClone(plantillaDeFabrica('cheque_suelto').formato);
  formato.montoEnLetras.anchoMm = formato.papel.anchoMm - formato.montoEnLetras.xMm - holguraMm;
  return formato;
}

/**
 * Lo que usan las pruebas de IC-15: bases de cheque propias (`ic15_*`, para no tocar las de fábrica), versiones que publica
 * soporte y limpieza de todo lo que quedó apuntando a ellas (las tablas de la instalación persisten entre archivos).
 */
export function escenarioDeVersiones(entorno: EntornoApi) {
  const sufijo = Date.now().toString(36);
  const clave = (nombre: string) => `ic15_${nombre}_${sufijo}`;

  const crearBase = async (nombre: string, holguraMm = 5): Promise<string> => {
    const creada = await entorno.soporte.post(RUTA_DE_SOPORTE, {
      clave: clave(nombre),
      nombre: `Base ${nombre}`,
      descripcion: 'Una base para las pruebas de adoptar versiones.',
      formato: formatoConHolgura(holguraMm),
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    return clave(nombre);
  };

  /** Soporte publica la versión siguiente con el monto en letras a `holguraMm` del borde. */
  const publicar = async (base: string, numeroActual: number, holguraMm: number) => {
    const publicada = await entorno.soporte.post(`${RUTA_DE_SOPORTE}/${base}/versiones`, {
      basadaEn: numeroActual,
      nombre: `Base ${base}`,
      descripcion: 'Una base para las pruebas de adoptar versiones.',
      formato: formatoConHolgura(holguraMm),
      motivo: 'Se corrió el monto en letras.',
    });
    expect(publicada.estado, JSON.stringify(publicada.cuerpo)).toBe(201);
    return publicada.cuerpo.numero as number;
  };

  const retirar = async (base: string) => {
    const retirada = await entorno.soporte.post(`${RUTA_DE_SOPORTE}/${base}/inactivar`, { motivo: 'Se retira.' });
    expect(retirada.estado, JSON.stringify(retirada.cuerpo)).toBe(200);
  };

  const limpiar = async (): Promise<void> => {
    const prefijo = `ic15\\_%`;
    const sinFormato = `formato_de_cheque_id = null, plantilla_de_cheque = null, version_de_plantilla = null,
      ajuste_de_formato = '{}'::jsonb, huella_probada = null, probado_por = null, probado_en = null`;
    await comoPropietario(
      `update bancos.chequeras set ${sinFormato} where plantilla_de_cheque like $1
         or formato_de_cheque_id in (select id from bancos.formatos_de_cheque where base like $1)`,
      [prefijo],
    );
    await comoPropietario(`delete from bancos.formatos_de_cheque where base like $1`, [prefijo]);
    await comoPropietario(`delete from bancos.retiros_de_versiones_de_cheque where clave like $1`, [prefijo]);
    await comoPropietario(`delete from bancos.versiones_de_plantillas_de_cheque where clave like $1`, [prefijo]);
    await comoPropietario(`delete from bancos.plantillas_de_cheque where clave like $1`, [prefijo]);
  };

  return { clave, crearBase, publicar, retirar, limpiar };
}
