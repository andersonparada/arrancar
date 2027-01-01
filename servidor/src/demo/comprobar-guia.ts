/** La guía «Ponga en marcha su empresa» de Inicio: en cada empresa de la demo, cumplida con datos reales. */
import type { ClienteDeDemo, SesionesDeDemo } from './cliente.js';
import type { CuentaDeDemo } from './cuentas-datos.js';
import { enPaso } from './paso.js';

/** Es opcional: no deja la guía a la vista aunque falte. */
const OPCIONALES = ['empresas.localidades'];
/** Quien trabaja sola no tiene a quién darle un rol ni un usuario (la quesería). */
const DE_QUIEN_TRABAJA_SOLA = ['core.roles', 'core.usuarios'];

interface Avance {
  pasos: { clave: string; hecho: boolean | null }[];
}

async function faltantes(dueno: ClienteDeDemo, empresa: string, opcionales: string[]): Promise<string[]> {
  const empresas = await dueno.get<{ id: string; nombre: string }[]>('/api/empresas');
  const empresaId = empresas.find(({ nombre }) => nombre === empresa)!.id;
  await dueno.put('/api/sesion/empresa-activa', { empresaId });
  const { pasos } = await dueno.get<Avance>('/api/puesta-en-marcha');
  return pasos
    .filter(({ clave, hecho }) => hecho !== true && !opcionales.includes(clave))
    .map(({ clave }) => `${empresa}: la guía de Inicio no tiene hecho el paso ${clave}.`);
}

async function faltantesDe(cuenta: CuentaDeDemo, sesiones: SesionesDeDemo): Promise<string[]> {
  const dueno = await sesiones.de(cuenta.propietario.usuario);
  const opcionales = cuenta.empleados.length > 0 ? OPCIONALES : [...OPCIONALES, ...DE_QUIEN_TRABAJA_SOLA];
  const lista: string[] = [];
  for (const { nombre } of cuenta.empresas) {
    lista.push(...(await enPaso(cuenta.nombre, `guía de ${nombre}`, () => faltantes(dueno, nombre, opcionales))));
  }
  return lista;
}

/** @returns los pasos sin hacer. */
export async function comprobarGuia(sesiones: SesionesDeDemo, cuentas: readonly CuentaDeDemo[]): Promise<string[]> {
  const lista: string[] = [];
  for (const cuenta of cuentas) lista.push(...(await faltantesDe(cuenta, sesiones)));
  return lista;
}
