import { expect } from 'vitest';
import { obtenerRegistroModulos } from '../../modulos/core/modulos-sistema/registro-global.js';
import { DocumentosPorPagarDePrueba } from './cuentas-por-pagar.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY, type EscenarioDeDocumentos } from './escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './escenario-de-cobros.js';
import { hacerAgenteElCliente } from './escenario-de-retenciones-de-venta.js';
import { NIT_DEL_CLIENTE } from './escenario-de-ventas.js';

export const RUTA_DE_COMPENSACIONES = `${RUTA_DE_CARTERA}/compensaciones`;
const DOCUMENTOS_POR_PAGAR = '/api/cuentas-por-pagar/documentos';

/**
 * Compensar puede estar en preparación: las pruebas publican sus permisos en el registro, que comparten los
 * archivos de un mismo proceso; quien lo cambia lo deja como estaba.
 */
export function publicarPermisosDeCompensar(publicados = true): void {
  for (const modulo of obtenerRegistroModulos().listar())
    for (const permiso of modulo.permisos)
      if (permiso.clave.startsWith('cuentas-por-cobrar.compensaciones.')) permiso.enPreparacion = !publicados;
}

export const exito = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

/** Una cuenta donde «Distribuidora Quiroa» es a la vez cliente y proveedor, con Cuentas por pagar y Bancos. */
export class EscenarioDeCompensaciones {
  private constructor(
    readonly cobros: EscenarioDeCobrosApi,
    readonly proveedorId: string,
    private readonly compras: { documentos: DocumentosPorPagarDePrueba; conceptoId: string },
  ) {}

  static async preparar(
    entorno: EntornoApi,
    usuario: string,
    otrosModulos: string[] = [],
  ): Promise<EscenarioDeCompensaciones> {
    const cobros = await EscenarioDeCobrosApi.preparar(entorno, usuario, ['cuentas-por-pagar', ...otrosModulos]);
    await hacerAgenteElCliente(cobros.escenario, { agenteDeRetencionIva: 'ninguno' });
    const { cuenta, terceroId } = cobros.escenario;
    exito(await cuenta.propietario.put(`/api/terceros/${terceroId}/proveedor`, {}));
    const tercero = exito(await cuenta.propietario.get(`/api/terceros/${terceroId}`));
    const concepto = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
      nombre: 'Medicinas',
      tipoPorOmision: 'bien',
      esProductoAgropecuario: false,
      esActivoFijo: false,
      activo: true,
    });
    const proveedorId = tercero.proveedor.id as string;
    const conceptoId = exito(concepto, 201).id as string;
    const documentos = { cuenta, proveedorId, terceroId, conceptoId, combustibleId: '' } as EscenarioDeDocumentos;
    const compras = { documentos: new DocumentosPorPagarDePrueba(documentos, HOY), conceptoId };
    return new EscenarioDeCompensaciones(cobros, proveedorId, compras);
  }

  get propietario() {
    return this.cobros.propietario;
  }

  get clienteId() {
    return this.cobros.clienteId;
  }

  /** Una factura nuestra a crédito; devuelve el id del cargo por cobrar. */
  async porCobrar(total = '1120.00'): Promise<string> {
    return (await this.cobros.facturar(total)).id;
  }

  /** Una factura del proveedor; autorizada salvo que se diga que no. Devuelve el id del cargo por pagar. */
  async porPagar(total = '1120.00', { autorizada = true } = {}): Promise<string> {
    const { documentos, conceptoId } = this.compras;
    const libroId = await documentos.registrar({
      proveedorId: this.proveedorId,
      nitEmisor: NIT_DEL_CLIENTE,
      lineas: [{ conceptoId, total }],
    });
    const id = (await documentos.fila(libroId))!.id;
    if (!autorizada) return id;
    exito(await this.propietario.post(`${DOCUMENTOS_POR_PAGAR}/registrar`, { documentos: [{ id }] }));
    exito(await this.propietario.post(`${DOCUMENTOS_POR_PAGAR}/autorizar`, { ids: [id] }));
    return id;
  }

  cuerpo(porCobrar: [string, string][], porPagar: [string, string][], cambios: Record<string, unknown> = {}) {
    const lineas = (pares: [string, string][]) => pares.map(([cargoId, monto]) => ({ cargoId, monto }));
    return {
      clienteId: this.clienteId,
      proveedorId: this.proveedorId,
      referenciaDelAcuerdo: 'Liquidación 1',
      porCobrar: lineas(porCobrar),
      porPagar: lineas(porPagar),
      confirmoSinRetencionPorPagar: true,
      confirmoElUmbral: true,
      claveDeIdempotencia: crypto.randomUUID(),
      ...cambios,
    };
  }

  compensar(cuerpo: Record<string, unknown>) {
    return this.propietario.post(RUTA_DE_COMPENSACIONES, cuerpo);
  }

  anular(id: string, cambios: Record<string, unknown> = { porErrorDeRegistro: true }) {
    return this.propietario.post(`${RUTA_DE_COMPENSACIONES}/${id}/anular`, { motivo: 'Me equivoqué', ...cambios });
  }

  async saldoPorCobrar(id: string): Promise<string> {
    return (await this.cobros.documento(id)).saldo;
  }

  async saldoPorPagar(id: string): Promise<string> {
    return exito(await this.propietario.get(`${DOCUMENTOS_POR_PAGAR}/${id}`)).saldo;
  }
}
