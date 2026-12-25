import { expect } from 'vitest';
import { ManejadorDuplicadoParaLaOrden } from '../../modulos/core/mediador/aplicacion/errores.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY } from './escenario-de-documentos.js';
import { hacerAgenteElCliente } from './escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './escenario-de-ventas.js';
import { conceptoGeneral, crearCuentaBancaria } from './escenarios-de-bancos.js';

export const RUTA_DE_CARTERA = '/api/cuentas-por-cobrar';

/** Libro de ventas pregunta al módulo si admite documentos nuevos: se responde con el interruptor real de la empresa. */
function responderElInterruptor(): void {
  try {
    mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.admite_documentos_nuevos', async (_datos, operador) => {
      const [fila] = await comoPropietario<{ cartera: boolean }>(
        'select cartera from cuentas_por_cobrar.funciones_de_empresa where empresa_id = $1',
        [operador.empresaId],
      );
      return { admite: fila?.cartera ?? false };
    });
  } catch (error) {
    if (!(error instanceof ManejadorDuplicadoParaLaOrden)) throw error;
  }
}

export interface FacturaDePrueba {
  /** El id del documento en la cartera. */
  id: string;
  /** El id del documento en Libro de ventas. */
  libro: string;
  /** La retención esperada, si el cliente es agente de retención. */
  retencion?: { id: string; monto: string };
}

/** La cuenta con Ventas y cobros, Bancos y un cliente agente de retención, más lo que los cobros necesitan a diario. */
export class EscenarioDeCobrosApi {
  private consecutivo = 0;

  private constructor(
    readonly escenario: EscenarioDeVentas,
    readonly cuentaBancariaId: string,
  ) {}

  static async preparar(entorno: EntornoApi, usuario: string, otros: string[] = []): Promise<EscenarioDeCobrosApi> {
    responderElInterruptor();
    const escenario = await prepararEscenarioDeVentas(entorno, usuario, [
      'terceros',
      'libro-de-compras',
      'libro-de-ventas',
      'cuentas-por-cobrar',
      'bancos',
      ...otros,
    ]);
    await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro' });
    const cuentaBancariaId = await crearCuentaBancaria(escenario.cuenta.propietario, 'Cuenta de cobros');
    return new EscenarioDeCobrosApi(escenario, cuentaBancariaId);
  }

  get propietario() {
    return this.escenario.cuenta.propietario;
  }

  get clienteId() {
    return this.escenario.clienteId;
  }

  /** Registra un cobro del cliente del escenario. */
  cobrar(cuerpo: Record<string, unknown>) {
    return this.propietario.post(`${RUTA_DE_CARTERA}/cobros`, { clienteId: this.clienteId, ...cuerpo });
  }

  async documento(id: string) {
    return (await this.propietario.get(`${RUTA_DE_CARTERA}/documentos/${id}`)).cuerpo;
  }

  /** Registra una factura en el libro (a crédito en la cartera) y la devuelve con su retención esperada si la hay. */
  async facturar(total = '1120.00', cambios: Record<string, unknown> = {}): Promise<FacturaDePrueba> {
    this.consecutivo += 1;
    const lineas = [{ conceptoDeIngresoId: this.escenario.conceptoId, total }];
    const respuesta = await this.propietario.post(
      RUTA_LIBRO,
      documentoDeVentaDePrueba(this.escenario, { serie: 'C', numero: String(this.consecutivo), lineas, ...cambios }),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const libro = respuesta.cuerpo.documento.id as string;
    const [fila] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.documentos where documento_id = $1',
      [libro],
    );
    return { id: fila!.id, libro, retencion: respuesta.cuerpo.documento.retenciones[0] };
  }

  /** Una nota de crédito de Bancos marcada para Ventas y cobros (el marcado en pantalla llega con Bancos). */
  async notaMarcada(monto: string): Promise<string> {
    const creada = await this.propietario.post('/api/bancos/notas', {
      cuentaBancariaId: this.cuentaBancariaId,
      tipo: 'credito',
      fecha: HOY,
      monto,
      referencia: 'Transferencia 77',
      beneficiario: 'Distribuidora Quiroa',
      observaciones: null,
      conceptoId: await conceptoGeneral(this.propietario),
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await comoPropietario(
      `update bancos.movimientos set concepto_id = (select id from bancos.conceptos where clave_de_sistema = 'cobro_a_cliente' and empresa_id = $1) where id = $2`,
      [this.escenario.cuenta.empresaId, creada.cuerpo.id],
    );
    return creada.cuerpo.id as string;
  }
}
