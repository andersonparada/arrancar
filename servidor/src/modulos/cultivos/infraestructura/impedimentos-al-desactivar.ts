import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { JornalesDePlanillaEnConfiguracion } from './jornales-de-planilla-en-configuracion.js';

const enPantalla = (fecha: string) => fecha.split('-').reverse().join('/');

/**
 * Planilla no se desactiva mientras Cultivos tome de ella los jornales (§12.6). Solo pesa en la cuenta que tiene
 * Cultivos; el origen es de la instalación, así que no hace falta mirar empresa por empresa.
 */
export async function impedimentoDePlanilla(cuentaId: string): Promise<string | null> {
  if (!(await new ModulosActivosDeLaCuentaEnRegistro().activosPara(cuentaId)).has('cultivos')) return null;
  const desde = await new JornalesDePlanillaEnConfiguracion().rigeDesde({ cuentaId, empresaId: null });
  return desde && `Cultivos toma los jornales de Planilla desde el ${enPantalla(desde)}: cámbielo primero.`;
}
