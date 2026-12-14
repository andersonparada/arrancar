import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';
import { consultar, haceDias, HOY } from './escenario-de-documentos.js';
import { conceptoGeneral } from './escenarios-de-bancos.js';
import { EscenarioDePagos } from './cuentas-por-pagar-pagar.js';
import type { ProveedorDePrueba } from './cuentas-por-pagar-contrasenas.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './cuentas-por-pagar.js';

const MOTIVO = 'Prueba de pagos de Cuentas por pagar en dólares';

/** Una cuenta de Bancos de la prueba. */
export interface CuentaDePago {
  id: string;
  chequeraId: string;
}

/**
 * Los pagos de Cuentas por pagar en moneda extranjera (MM-C3): una empresa con Cuentas por pagar, Bancos y Multimoneda,
 * una cuenta en dólares con fondos y el dólar a 7.5 los días que importan. La cuenta en quetzales es la de
 * `EscenarioDePagos`.
 */
export class PagosEnDolares {
  private constructor(
    readonly e: EscenarioDePagos,
    readonly cuentaEnDolares: CuentaDePago,
  ) {}

  static async preparar(entorno: EntornoApi, usuario: string): Promise<PagosEnDolares> {
    const e = await EscenarioDePagos.conModulos({
      entorno,
      usuario,
      fiscal: { agenteDeRetencionIva: 'contribuyente_especial', esAgenteDeRetencionIsr: true },
      modulos: [...MODULOS_DE_CUENTAS_POR_PAGAR, 'multimoneda'],
    });
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.mundo.escenario.cuenta.empresaId });
    for (const fecha of [haceDias(31), haceDias(3), HOY]) {
      const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
        ...{ moneda: 'USD', fecha, referencia: '7.5', motivo: MOTIVO },
      });
      expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
    }
    return new PagosEnDolares(e, await PagosEnDolares.cuentaConFondos(e));
  }

  /** Quita los tipos de cambio de la prueba. */
  static async limpiar(): Promise<void> {
    await consultar('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
  }

  private static async cuentaConFondos(e: EscenarioDePagos): Promise<CuentaDePago> {
    const propietario = e.propietario();
    const banco = await propietario.post('/api/bancos/bancos', {
      nombre: 'Banco en dólares',
      observaciones: null,
      activo: true,
    });
    const creada = await propietario.post('/api/bancos/cuentas-bancarias', {
      ...{ nombre: 'Cuenta en dólares', bancoId: banco.cuerpo.id, numero: 'usd-1', tipo: 'monetaria', moneda: 'USD' },
      ...{ observaciones: null, activo: true },
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const id = creada.cuerpo.id as string;
    const chequera = await propietario.post(`/api/bancos/cuentas-bancarias/${id}/chequeras`, {
      ...{ serie: null, desde: 1, hasta: 50 },
    });
    const deposito = await propietario.post('/api/bancos/notas', {
      ...{ cuentaBancariaId: id, tipo: 'credito', fecha: HOY, monto: '50000.00', referencia: 'Fondos en dólares' },
      ...{ beneficiario: null, observaciones: null, conceptoId: await conceptoGeneral(propietario) },
    });
    expect(deposito.estado, JSON.stringify(deposito.cuerpo)).toBe(201);
    return { id, chequeraId: chequera.cuerpo.id as string };
  }

  /** Un cargo autorizado del proveedor, en dólares o en quetzales, dentro de una contraseña vigente. */
  async cargo(proveedor: ProveedorDePrueba, { total = '1120.00', moneda = 'USD' } = {}) {
    const { documentos, escenario } = this.e.mundo;
    const libroId = await documentos.registrar({
      ...{ proveedorId: proveedor.proveedorId, nitEmisor: proveedor.nitEmisor, moneda },
      lineas: [{ conceptoId: escenario.conceptoId, total }],
    });
    const cargo = await this.e.autorizar((await documentos.fila(libroId))!.id);
    return { cargo, contrasena: await this.e.contrasena(proveedor, [cargo]) };
  }

  /** Un proveedor con un cargo en dólares autorizado y en su contraseña. */
  async proveedorConCargo(total = '1120.00', moneda = 'USD') {
    const proveedor = await this.e.mundo.unProveedor();
    return { proveedor, ...(await this.cargo(proveedor, { total, moneda })) };
  }

  /** El cuerpo de un cheque de la cuenta en dólares. */
  chequeEnDolares(proveedorId: string, aplicaciones: Array<{ cargoId: string; monto: string }>, cambios = {}) {
    return { forma: 'cheque', proveedorId, chequeraId: this.cuentaEnDolares.chequeraId, aplicaciones, ...cambios };
  }

  /** El cuerpo de una nota de débito contra la cuenta en dólares. */
  notaEnDolares(proveedorId: string, aplicaciones: Array<{ cargoId: string; monto: string }>, cambios = {}) {
    return {
      forma: 'nota_de_debito',
      proveedorId,
      cuentaBancariaId: this.cuentaEnDolares.id,
      aplicaciones,
      ...cambios,
    };
  }
}
