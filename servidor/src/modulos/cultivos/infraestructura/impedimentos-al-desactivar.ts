import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { enDiaMesAnio } from '../dominio/subproducto-tras-cierre.js';
import { iniciosDeJornalesDeLaCuenta } from './persistencia/inicio-de-jornales.consulta.js';

/**
 * Planilla no se desactiva mientras alguna empresa de la cuenta tome de ella los jornales (§12.6). Solo pesa en la
 * cuenta que tiene Cultivos.
 */
export async function impedimentoDePlanilla(cuentaId: string): Promise<string | null> {
  if (!(await new ModulosActivosDeLaCuentaEnRegistro().activosPara(cuentaId)).has('cultivos')) return null;
  const [desde, ...otras] = await iniciosDeJornalesDeLaCuenta(cuentaId);
  if (!desde) return null;
  const donde = otras.length > 0 ? ` en ${otras.length + 1} empresas de la cuenta` : '';
  return `Cultivos toma los jornales de Planilla${donde} desde el ${enDiaMesAnio(desde)}: cámbielo primero.`;
}
