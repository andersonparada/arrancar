/**
 * El escenario de CT-ORI-f: una empresa con Bancos, Cuentas por pagar y Contabilidad y su apertura, encender y apagar
 * módulos, la carga inicial y lo que un rechazo no puede cambiar.
 */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import {
  cargarSaldosIniciales,
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  RUTA_DE_INICIO,
  type CuentasDeApertura,
  type EmpresaDeApertura,
} from './escenario-de-apertura-api.js';

export interface EmpresaConApertura extends EmpresaDeApertura {
  cuentas: CuentasDeApertura;
}

type Respuesta = { estado: number; cuerpo: any };

export const esperar = (respuesta: Respuesta, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

const rutaDeModulo = ({ escenario }: EmpresaDeApertura, modulo: string) =>
  `/api/plataforma/cuentas/${escenario.cuenta.cuentaId}/modulos/${modulo}`;

export async function apagar(entorno: EntornoApi, empresa: EmpresaDeApertura, modulo: string): Promise<void> {
  esperar(await entorno.soporte.delete(rutaDeModulo(empresa, modulo)));
}

export async function encender(entorno: EntornoApi, empresa: EmpresaDeApertura, modulo: string): Promise<void> {
  esperar(await entorno.soporte.put(rutaDeModulo(empresa, modulo)));
}

const rutaDeLaCarga = ({ empresaId }: EmpresaDeApertura, parte: string) =>
  `/api/empresas/${empresaId}/carga-inicial${parte}`;

export const reabrir = (empresa: EmpresaDeApertura) =>
  empresa.propietario.post(rutaDeLaCarga(empresa, '/reabrir'), { motivo: 'Corregir' });

export const cerrar = (empresa: EmpresaDeApertura) =>
  empresa.propietario.post(rutaDeLaCarga(empresa, '/cerrar'), { motivo: 'Lista' });

export const fecharLaCarga = (empresa: EmpresaDeApertura, fechaDeInicio: string) =>
  empresa.propietario.put(rutaDeLaCarga(empresa, ''), { fechaDeInicio });

export const revisionDeLaCarga = async (empresa: EmpresaDeApertura) =>
  esperar(await empresa.propietario.get(rutaDeLaCarga(empresa, '/revision-de-cierre'))).modulos.find(
    ({ nombreDelModulo }: { nombreDelModulo: string }) => nombreDelModulo === 'Contabilidad',
  );

export const armar = (empresa: EmpresaDeApertura) => empresa.propietario.post(`${RUTA_DE_INICIO}/aperturas`, null);

export const vistaPrevia = async (empresa: EmpresaDeApertura, fecha = '2026-01-01') =>
  esperar(await empresa.propietario.get(`${RUTA_DE_INICIO}/vista-previa-de-aperturas?fecha=${fecha}`));

/** La contabilidad iniciada «desde la carga» con sus cuentas y saldos; con `cerrada`, la apertura queda armada. */
export async function empresaConApertura(
  entorno: EntornoApi,
  usuario: string,
  { cerrada = true } = {},
): Promise<EmpresaConApertura> {
  const empresa = await empresaConModulosDeApertura(entorno, usuario);
  esperar(await iniciarContabilidadDeApertura(empresa));
  const cuentas = await crearCuentasDeApertura(empresa);
  await cargarSaldosIniciales(empresa);
  if (cerrada) esperar(await cerrar(empresa));
  return { ...empresa, cuentas };
}

/** Lo que un rechazo no puede cambiar: la carga, el inicio, las partidas, la auditoría y los eventos. */
export async function foto({ empresaId }: EmpresaDeApertura): Promise<unknown> {
  const [fila] = await comoPropietario(
    `select (select to_jsonb(c) from empresas.cargas_iniciales c where c.empresa_id = $1) as carga,
       (select to_jsonb(i) from contabilidad.inicios i where i.empresa_id = $1) as inicio,
       (select jsonb_agg(to_jsonb(p) order by p.id) from contabilidad.partidas p where p.empresa_id = $1) as partidas,
       (select count(*) from core.auditoria where empresa_id = $1) as auditoria,
       (select count(*) from core.registro_de_eventos where empresa_id = $1) as eventos`,
    [empresaId],
  );
  return fila;
}

/** La acción responde 422 con el código, sin cambiar nada; devuelve el mensaje. */
export async function rechazada(
  empresa: EmpresaDeApertura,
  codigo: string,
  accion: () => Promise<Respuesta>,
): Promise<string> {
  const antes = await foto(empresa);
  const cuerpo = esperar(await accion(), 422);
  expect(cuerpo.error.codigo).toBe(codigo);
  expect(await foto(empresa)).toEqual(antes);
  return cuerpo.error.mensaje as string;
}

/** El saldo deudor de la cuenta en las partidas contabilizadas, en quetzales con dos decimales. */
export async function saldoDe(empresa: EmpresaDeApertura, cuentaId: string): Promise<string> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(l.debe - l.haber), 0)::numeric(14,2)::text as saldo from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.estado = 'contabilizada'
      where p.empresa_id = $1 and l.cuenta_id = $2`,
    [empresa.empresaId, cuentaId],
  );
  return fila!.saldo;
}

export const iniciadaEn = async ({ empresaId }: EmpresaDeApertura): Promise<unknown> =>
  (
    await comoPropietario<{ iniciada_en: unknown }>(
      'select iniciada_en from contabilidad.inicios where empresa_id = $1',
      [empresaId],
    )
  )[0]?.iniciada_en;
