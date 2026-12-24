/**
 * El escenario de las pruebas de la apertura de Activos fijos (CT-ORI-b): una empresa nueva, sus cuentas y enlaces, los
 * hechos del auxiliar y los saldos del mayor y de la cuadratura a una fecha.
 */
import { expect } from 'vitest';
import { crearCuentaDeDetalle, enlazarCostosManuales } from './contabilidad-de-modulos.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { claseDe, datosDeActivo } from './escenario-de-activos.js';
import { ACTIVOS, DEPRECIACION } from './escenario-de-divisiones.js';
import { fijarFechaDeInicio, rutaDeCarga } from './escenario-de-saldos-de-activos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';

const CONTABILIDAD = '/api/contabilidad';

/** `manuales` es la cuenta de los costos sin factura en el libro. */
type Cuentas = Record<'activo' | 'obra' | 'acumulada' | 'puente', string> & { manuales?: string };

export interface EmpresaDeApertura {
  cuenta: CuentaDePrueba;
  claseId: string;
  cuentas: Cuentas;
}

export const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

export async function empresaDeApertura(
  entorno: EntornoApi,
  alta: { usuario: string; desde: string; mesSiguiente?: boolean },
): Promise<EmpresaDeApertura> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: `Apertura ${alta.usuario}`,
    usuario: alta.usuario,
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'],
  });
  if (alta.mesSiguiente) {
    exigir(await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId }));
    const regla = { nivel: 'empresa', valor: 'mes_siguiente', motivo: 'La empresa deprecia desde el mes siguiente' };
    exigir(await entorno.soporte.put('/api/configuracion/activos-fijos.depreciacion.primer_mes', regla), 204);
  }
  exigir(await fijarFechaDeInicio(cuenta, alta.desde));
  const claseId = await claseDe(cuenta, 'Instalaciones y mobiliario');
  return { cuenta, claseId, cuentas: { activo: '', obra: '', acumulada: '', puente: '' } };
}

/** Un activo de `cantidad` piezas con un costo manual capitalizado ese día; con `enUso`, a `meses` y sin residual. */
export async function activoCon(
  { cuenta, claseId }: EmpresaDeApertura,
  datos: { fecha: string; monto: string; cantidad?: number; enUso?: string; meses?: number },
): Promise<string> {
  const { fecha, monto, cantidad = 1, enUso, meses = 12 } = datos;
  const { propietario } = cuenta;
  const creado = await propietario.post(ACTIVOS, datosDeActivo(claseId, { cantidad, fechaDeAdquisicion: fecha }));
  exigir(creado, 201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha,
    monto,
    documentoDeSoporte: 'Factura',
  };
  exigir(await propietario.post(`${ACTIVOS}/${id}/costos`, costo), 201);
  await comoPropietario('update activos_fijos.costos set creado_en = $2 where activo_id = $1', [
    id,
    `${fecha}T12:00:00Z`,
  ]);
  if (!enUso) return id;
  const uso = { fechaDeInicioDeUso: enUso, porcentajeFiscal: '20.00', vidaUtilContableMeses: meses };
  exigir(await propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, { ...uso, valorResidual: '0.00' }));
  return id;
}

export async function cerrarMeses({ cuenta }: EmpresaDeApertura, ...meses: string[]): Promise<void> {
  for (const mes of meses) {
    const revision = await cuenta.propietario.get(`${DEPRECIACION}/${mes}/revision`);
    exigir(await cuenta.propietario.post(`${DEPRECIACION}/${mes}/cerrar`, { huella: revision.cuerpo.huella }));
  }
}

export async function crearCuentasYEnlaces({ cuenta, claseId }: EmpresaDeApertura): Promise<Cuentas> {
  const { propietario } = cuenta;
  for (const [codigo, nombre, tipo] of [
    ['1', 'Activo', 'balance'],
    ['2', 'Gastos', 'resultados'],
  ]) {
    const mayor = { codigo, nombre, tipo, esDeDetalle: false, naturaleza: 'deudora' };
    exigir(await propietario.post(`${CONTABILIDAD}/cuentas`, mayor), 201);
  }
  const balance = (codigo: string, nombre: string) => crearCuentaDeDetalle(propietario, { codigo, nombre });
  const gasto = (codigo: string, nombre: string) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, resultados: true });
  const cuentas = {
    activo: await balance('1.1', 'Mobiliario'),
    obra: await balance('1.2', 'Construcciones en curso'),
    acumulada: await balance('1.3', 'Depreciación acumulada'),
    puente: await crearCuentaDeDetalle(propietario, {
      codigo: '1.4',
      nombre: 'Puente de compras',
      rubro: 'otros_activos',
    }),
  };
  const enlaces: Array<[string, string | null, string]> = [
    ['activo_fijo', claseId, cuentas.activo],
    ['construcciones_en_curso', null, cuentas.obra],
    ['depreciacion_acumulada', claseId, cuentas.acumulada],
    ['puente_de_apertura', null, await balance('1.5', 'Puente de apertura')],
    ['puente_compras_de_activos', null, cuentas.puente],
    ['gasto_de_depreciacion', null, await gasto('2.1', 'Depreciación')],
    ['perdida_en_baja_de_activos', null, await gasto('2.2', 'Pérdida en bajas')],
  ];
  for (const [rol, llave, cuentaId] of enlaces)
    exigir(await propietario.put(`${CONTABILIDAD}/enlaces/${rol}`, { llave, cuentaId }));
  return { ...cuentas, manuales: await enlazarCostosManuales(propietario) };
}

/** Cierra la carga inicial y deja la contabilidad con su fecha de inicio y sus enlaces, todavía sin apertura. */
export async function iniciarContabilidad(empresa: EmpresaDeApertura, fecha: string): Promise<void> {
  const { propietario } = empresa.cuenta;
  exigir(await propietario.post(rutaDeCarga(empresa.cuenta, 'cerrar'), { motivo: 'Lista' }));
  exigir(await propietario.put(`${CONTABILIDAD}/inicio`, { fecha, caso: 'posterior', mascara: '9.9.99.99' }));
  empresa.cuentas = await crearCuentasYEnlaces(empresa);
}

export const armarApertura = async ({ cuenta }: EmpresaDeApertura) =>
  exigir(await cuenta.propietario.post(`${CONTABILIDAD}/inicio/aperturas`, null));

/** El saldo deudor de la cuenta en el mayor a la fecha, en centavos. */
export async function saldoAl(cuentaId: string, fecha: string): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2`,
    [cuentaId, fecha],
  );
  return Number(fila!.saldo);
}

/** Las diferencias de la cuadratura en el costo, las obras y la depreciación acumulada, con corte en la fecha. */
export async function diferencias({ cuenta, cuentas }: EmpresaDeApertura, corte: string): Promise<unknown[]> {
  const respuesta = await cuenta.propietario.get(`${CONTABILIDAD}/reportes/cuadraturas?corte=${corte}`);
  exigir(respuesta);
  const propias = [cuentas.activo, cuentas.obra, cuentas.acumulada];
  return (respuesta.cuerpo.diferencias as Array<{ cuentaId: string }>).filter((d) => propias.includes(d.cuentaId));
}

/** El costo y la depreciación acumulada de la clase en el mayor a la fecha, en centavos (la acumulada, acreedora). */
export async function saldosDeLaClase({ cuentas }: EmpresaDeApertura, fecha: string) {
  return {
    costo: await saldoAl(cuentas.activo, fecha),
    acumulada: 0 - (await saldoAl(cuentas.acumulada, fecha)),
  };
}

/** El registro de activos al corte del mes: cuántos activos trae y el costo total en cada libro. */
export async function registroAl({ cuenta }: EmpresaDeApertura, corte: string) {
  const respuesta = await cuenta.propietario.get(`/api/activos-fijos/reportes/registro-de-activos?corte=${corte}`);
  exigir(respuesta);
  const { filas, total } = respuesta.cuerpo;
  return { activos: filas.length as number, costo: total.costo as string, baseFiscal: total.baseFiscal as string };
}
