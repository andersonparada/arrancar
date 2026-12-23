/**
 * El escenario de CT-ORI-c (no se deshace lo que recogió la apertura): carga al 1 de marzo, contabilidad desde el 1 de
 * junio, los hechos de Activos fijos y la comprobación de que un rechazo no cambia el activo, la auditoría ni los eventos.
 */
import { expect } from 'vitest';
import { interpretarErrorDePostgres } from '../../modulos/core/compartido/infraestructura/errores-de-postgres.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { claseDe } from './escenario-de-activos.js';
import {
  activoCon,
  empresaDeApertura,
  exigir,
  iniciarContabilidad,
  type EmpresaDeApertura,
} from './escenario-de-apertura-de-activos.js';
import { baja } from './escenario-de-bajas-de-activos.js';
import { ACTIVOS } from './escenario-de-divisiones.js';
import { rutaDeCarga } from './escenario-de-saldos-de-activos.js';

export const BAJAS = '/api/activos-fijos/bajas';
export const INICIO = '2026-06-01';

/** Un motivo esperado del rechazo: el código y el día del hecho como sale en el mensaje. */
export interface Rechazo {
  codigo: string;
  dia: string;
}

export const empresaDesdeMarzo = (entorno: EntornoApi, usuario: string) =>
  empresaDeApertura(entorno, { usuario, desde: '2026-03-01' });

/** Cierra la carga, fija el inicio con sus enlaces y enlaza también las otras clases que usa la prueba. */
export async function iniciar(empresa: EmpresaDeApertura, ...otrasClases: string[]): Promise<void> {
  await iniciarContabilidad(empresa, INICIO);
  for (const nombre of otrasClases) {
    const llave = await claseDe(empresa.cuenta, nombre);
    for (const [rol, cuentaId] of [
      ['activo_fijo', empresa.cuentas.activo],
      ['depreciacion_acumulada', empresa.cuentas.acumulada],
    ])
      exigir(await empresa.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId }));
  }
}

/** Un activo comprado el 5 de abril y en uso desde el 10. */
export const enUsoDesdeAbril = (empresa: EmpresaDeApertura, monto = '1200.00') =>
  activoCon(empresa, { fecha: '2026-04-05', monto, enUso: '2026-04-10' });

/** Da de baja (destrucción) en la fecha y devuelve el id de la baja. */
export async function darDeBaja({ cuenta }: EmpresaDeApertura, activoId: string, fecha: string): Promise<string> {
  const creada = await cuenta.propietario.post(BAJAS, baja(activoId, { fecha }));
  exigir(creada, 201);
  return creada.cuerpo.id as string;
}

export const anularBaja = ({ cuenta }: EmpresaDeApertura, bajaId: string) =>
  cuenta.propietario.post(`${BAJAS}/${bajaId}/anular`, { motivo: 'No era así' });

export const quitarDeUso = ({ cuenta }: EmpresaDeApertura, activoId: string) =>
  cuenta.propietario.post(`${ACTIVOS}/${activoId}/quitar-de-uso`);

export const reabrirCarga = async ({ cuenta }: EmpresaDeApertura) =>
  exigir(await cuenta.propietario.post(rutaDeCarga(cuenta, 'reabrir'), { motivo: 'Corregir' }));

export const cerrarCarga = async ({ cuenta }: EmpresaDeApertura) =>
  exigir(await cuenta.propietario.post(rutaDeCarga(cuenta, 'cerrar'), { motivo: 'Lista otra vez' }));

/** Lo que un rechazo no puede cambiar. */
async function foto(empresaId: string): Promise<unknown> {
  const de = (tabla: string) => `(select jsonb_agg(to_jsonb(t) order by t.id) from ${tabla} t where t.empresa_id = $1)`;
  const [fila] = await comoPropietario(
    `select ${de('activos_fijos.activos')} as activos, ${de('activos_fijos.costos')} as costos,
       ${de('activos_fijos.tramos')} as tramos, ${de('activos_fijos.bajas')} as bajas,
       (select count(*) from core.auditoria where empresa_id = $1) as auditoria,
       (select count(*) from core.registro_de_eventos where empresa_id = $1) as eventos`,
    [empresaId],
  );
  return fila;
}

const rutaDeContabilidad = ({ cuenta }: EmpresaDeApertura) =>
  `/api/plataforma/cuentas/${cuenta.cuentaId}/modulos/contabilidad`;

/** Corre la prueba con Contabilidad encendida y otra vez apagada; la deja encendida. */
async function conYSinContabilidad(
  entorno: EntornoApi,
  empresa: EmpresaDeApertura,
  prueba: () => Promise<void>,
): Promise<void> {
  await prueba();
  exigir(await entorno.soporte.delete(rutaDeContabilidad(empresa)));
  try {
    await prueba();
  } finally {
    exigir(await entorno.soporte.put(rutaDeContabilidad(empresa)));
  }
}

/** La acción por la API responde 422 con el código y el día, sin cambiar nada, con Contabilidad encendida y apagada. */
export async function rechaza(
  entorno: EntornoApi,
  empresa: EmpresaDeApertura,
  esperado: Rechazo & { accion: () => Promise<{ estado: number; cuerpo: any }> },
): Promise<void> {
  await conYSinContabilidad(entorno, empresa, async () => {
    const antes = await foto(empresa.cuenta.empresaId);
    const respuesta = await esperado.accion();
    exigir(respuesta, 422);
    expect(respuesta.cuerpo.error.codigo).toBe(esperado.codigo);
    expect(respuesta.cuerpo.error.mensaje).toContain(esperado.dia);
    expect(await foto(empresa.cuenta.empresaId)).toEqual(antes);
  });
}

/** Lo mismo para una orden del mediador, que no pasa por la API. */
export async function rechazaLaOrden(
  entorno: EntornoApi,
  empresa: EmpresaDeApertura,
  esperado: Rechazo & { accion: () => Promise<unknown> },
): Promise<void> {
  await conYSinContabilidad(entorno, empresa, async () => {
    const antes = await foto(empresa.cuenta.empresaId);
    const fallo = await esperado.accion().then(
      () => null,
      (error: unknown) => interpretarErrorDePostgres(error),
    );
    expect(fallo).toMatchObject({ codigo: esperado.codigo, message: expect.stringContaining(esperado.dia) });
    expect(await foto(empresa.cuenta.empresaId)).toEqual(antes);
  });
}
