import { expect } from 'vitest';
import type { Operador } from '../../modulos/core/compartido/aplicacion/operador.js';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { conceptoGeneral } from './escenarios-de-bancos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';
import { MODULOS_CON_CUENTAS_POR_PAGAR, operadorDeLaCuenta } from './ordenes-de-bancos.js';

export const HOY = new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });
const MOTIVO = 'Prueba de Bancos en dólares';

/**
 * Una empresa con Bancos, Cuentas por pagar y Multimoneda, y otra solo con Bancos; el dólar vale 7.5 hoy. Sirve a las
 * pruebas de las reglas de Bancos con moneda (MM-B2).
 */
export class BancosEnDolares {
  private secuencia = 0;

  readonly con: CuentaDePrueba;
  readonly sin: CuentaDePrueba;
  readonly operador: Operador;
  readonly conceptoId: string;

  private constructor(
    private readonly entorno: EntornoApi,
    base: { con: CuentaDePrueba; sin: CuentaDePrueba; operador: Operador; conceptoId: string },
  ) {
    ({ con: this.con, sin: this.sin, operador: this.operador, conceptoId: this.conceptoId } = base);
  }

  /** Da de alta las dos empresas y carga el tipo de hoy (soporte); `usuario` hace único al propietario. */
  static async preparar(entorno: EntornoApi, usuario: string): Promise<BancosEnDolares> {
    const con = await darDeAltaCuenta(entorno, {
      nombre: `Bancos en dolares ${usuario}`,
      usuario: `${usuario}con`,
      modulos: [...MODULOS_CON_CUENTAS_POR_PAGAR, 'multimoneda'],
    });
    const sin = await darDeAltaCuenta(entorno, {
      nombre: `Bancos sin multimoneda ${usuario}`,
      usuario: `${usuario}sin`,
      modulos: ['bancos'],
    });
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: con.empresaId });
    const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
      moneda: 'USD',
      fecha: HOY,
      referencia: '7.5',
      motivo: MOTIVO,
    });
    expect(tipo.estado).toBe(201);
    const operador = await operadorDeLaCuenta(con);
    return new BancosEnDolares(entorno, { con, sin, operador, conceptoId: await conceptoGeneral(con.propietario) });
  }

  /** Carga el tipo del dólar (7.5) de otra fecha; `limpiar` también lo quita. */
  async tipoDelDolarEn(fecha: string): Promise<void> {
    const tipo = await this.entorno.soporte.post('/api/tipos-de-cambio', {
      moneda: 'USD',
      fecha,
      referencia: '7.5',
      motivo: MOTIVO,
    });
    expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
  }

  /** Quita el tipo de cambio de la prueba. */
  async limpiar(): Promise<void> {
    await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
  }

  get propietario(): ClienteApi {
    return this.con.propietario;
  }

  async movimientoDe(id: string) {
    return (await this.propietario.get(`/api/bancos/notas/${id}`)).cuerpo;
  }

  async cuentaDe(id: string) {
    return (await this.propietario.get(`/api/bancos/cuentas-bancarias/${id}`)).cuerpo;
  }

  /** Una cuenta nueva en la moneda pedida, con una chequera del 1 al 50. */
  async cuentaEn(moneda: string): Promise<{ id: string; chequeraId: string }> {
    this.secuencia += 1;
    const banco = await this.propietario.post('/api/bancos/bancos', {
      nombre: `Banco multimoneda ${this.secuencia}`,
      observaciones: null,
      activo: true,
    });
    const creada = await this.propietario.post('/api/bancos/cuentas-bancarias', {
      nombre: `Cuenta ${moneda} ${this.secuencia}`,
      bancoId: banco.cuerpo.id as string,
      numero: `mm-${this.secuencia}`,
      tipo: 'monetaria',
      moneda,
      observaciones: null,
      activo: true,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const id = creada.cuerpo.id as string;
    const chequera = await this.propietario.post(`/api/bancos/cuentas-bancarias/${id}/chequeras`, {
      serie: null,
      desde: 1,
      hasta: 50,
    });
    return { id, chequeraId: chequera.cuerpo.id as string };
  }

  nota(cuentaBancariaId: string, cambios: Record<string, unknown> = {}) {
    return this.propietario.post('/api/bancos/notas', {
      cuentaBancariaId,
      tipo: 'credito',
      fecha: HOY,
      monto: '1000.00',
      referencia: null,
      beneficiario: null,
      observaciones: null,
      conceptoId: this.conceptoId,
      ...cambios,
    });
  }

  /** Una cuenta con USD 1,000.00 de entrada hoy, para poder debitarla. */
  async cuentaConDolares() {
    const cuenta = await this.cuentaEn('USD');
    expect((await this.nota(cuenta.id)).estado).toBe(201);
    return cuenta;
  }
}
