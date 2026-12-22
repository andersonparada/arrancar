import { expect } from 'vitest';
import type { Operador } from '../../modulos/core/compartido/aplicacion/operador.js';
import type { EntornoApi } from './entorno-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './contabilidad-de-modulos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  type EscenarioDeAsignaciones,
} from './escenario-de-asignaciones.js';
import { operadorDeLaCuenta } from './ordenes-de-bancos.js';
import { permitirSobregiro } from './resolver-solicitudes.js';

/** Bancos y Cultivos en una cuenta con Cuentas por pagar, carga inicial y una chequera que ya se puede imprimir. */
export interface EscenarioDeOrigenDeBancos {
  e: EscenarioDeAsignaciones;
  operador: Operador;
  chequeraId: string;
  /** Deja Cultivos como se pide (activo o apagado) en la cuenta. */
  dejarCultivos(activo: boolean): Promise<void>;
  /** Asigna costo al movimiento (con Cultivos activo) y deja el módulo como se pide. */
  asignar(movimientoId: string, activo: boolean): Promise<void>;
  /** Una nota de débito de Q300.00 con costo asignado. */
  notaAsignada(activo: boolean): Promise<string>;
}

async function crearChequera(e: EscenarioDeAsignaciones): Promise<string> {
  const ruta = `/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}/chequeras`;
  const creada = await propietarioDe(e).post(ruta, { serie: null, desde: 1, hasta: 20 });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  await propietarioDe(e).patch(`/api/bancos/chequeras/${creada.cuerpo.id}/formato`, {
    formatoDeChequeId: null,
    plantillaDeCheque: 'cheque_suelto',
  });
  return creada.cuerpo.id as string;
}

export async function armarOrigenDeBancos(entorno: EntornoApi, usuario: string): Promise<EscenarioDeOrigenDeBancos> {
  const e = await armarEscenarioDeAsignaciones(entorno, usuario, ['bancos', 'cuentas-por-pagar']);
  await fijarElInicioDeLaEmpresa(e.siembras.cuenta, '2026-01-01');
  await permitirSobregiro(entorno, e.siembras.cuenta.empresaId, true);
  const cicloId = await nuevoCicloDe(e);
  const ruta = `/api/plataforma/cuentas/${e.siembras.cuenta.cuentaId}/modulos/cultivos`;
  const dejarCultivos = async (activo: boolean) => {
    const respuesta = await (activo ? entorno.soporte.put(ruta) : entorno.soporte.delete(ruta));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  };
  const asignar = async (movimientoId: string, activo: boolean) => {
    await dejarCultivos(true);
    const cuerpo = { origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto: '5' };
    const creada = await propietarioDe(e).post(RUTA_DE_ASIGNACIONES, cuerpoDeAsignacion(e, cuerpo));
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await dejarCultivos(activo);
  };
  const notaAsignada = async (activo: boolean) => {
    await dejarCultivos(true);
    const movimientoId = await registrarEgreso(e, '300.00');
    await asignar(movimientoId, activo);
    return movimientoId;
  };
  return {
    e,
    operador: await operadorDeLaCuenta(e.siembras.cuenta),
    chequeraId: await crearChequera(e),
    dejarCultivos,
    asignar,
    notaAsignada,
  };
}

/** El movimiento y sus rastros: lo que un rechazo no debe tocar. */
export async function fotoDelMovimiento(s: EscenarioDeOrigenDeBancos, movimientoId: string) {
  const [foto] = await comoPropietario(
    `select (select to_jsonb(m) from bancos.movimientos m where m.id = $1) movimiento,
            (select count(*) from core.auditoria a where a.empresa_id = $2) auditorias,
            (select count(*) from core.registro_de_eventos r where r.empresa_id = $2) eventos`,
    [movimientoId, s.e.siembras.cuenta.empresaId],
  );
  return foto;
}
