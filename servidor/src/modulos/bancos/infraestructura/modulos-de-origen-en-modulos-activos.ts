import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { Mediador } from '../../core/mediador/aplicacion/mediador.js';
import { mediador } from '../../core/mediador/contexto.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { COMPRAS_PAGADAS_SIN_CUENTAS_POR_PAGAR } from '../dominio/asignacion-de-concepto.js';
import type { ModulosDeOrigen } from '../aplicacion/puertos/modulos-de-origen.js';

const MODULO_CUENTAS_POR_COBRAR = 'cuentas-por-cobrar';

type Empresa = Pick<Operador, 'cuentaId' | 'empresaId'>;

/** La variable del Libro de compras se lee por su clave (como hace Contabilidad): Bancos no importa ese módulo. */
const anotaComprasPagadas = ({ cuentaId, empresaId }: Empresa): Promise<boolean> =>
  configuracion.lector.obtener<boolean>('libro-de-compras.compras_pagadas.activas', { cuentaId, empresaId });

/**
 * Lo dicen los módulos activos de la cuenta (los mismos que consulta el mediador). Con una excepción (§24.6-C):
 * Ventas y cobros activo pero con la cartera apagada **no cuenta como origen** en `activos()`, porque nadie
 * registraría los conceptos que Bancos le reserva (cobro, devolución y cheque rechazado) y tampoco se podrían elegir
 * a mano. `estaActivo()` sí lee el módulo tal cual: quien revisa cambios debe seguir avisándole.
 */
export class ModulosDeOrigenEnModulosActivos implements ModulosDeOrigen {
  constructor(
    private readonly modulosActivos: ModulosActivosDeLaCuenta,
    private readonly ordenes: Pick<Mediador, 'enviar'> = mediador,
    private readonly comprasPagadas: (empresa: Empresa) => Promise<boolean> = anotaComprasPagadas,
  ) {}

  /** Si la empresa anota sus compras como pagadas y la cuenta no usa Cuentas por pagar. */
  async pagaComprasSinCuentasPorPagar(empresa: Empresa): Promise<boolean> {
    const activos = await this.modulosActivos.activosPara(empresa.cuentaId);
    if (!activos.has('libro-de-compras') || activos.has('cuentas-por-pagar')) return false;
    return this.comprasPagadas(empresa);
  }

  async estaActivo({ cuentaId }: Operador, modulo: string): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has(modulo);
  }

  async activos(operador: Operador): Promise<ReadonlySet<string>> {
    const activos = await this.deLaEmpresa(operador);
    if (!activos.has(MODULO_CUENTAS_POR_COBRAR)) return activos;
    const { admite } = await this.ordenes.enviar(operador, 'cuentas-por-cobrar.admite_documentos_nuevos', {});
    return admite ? activos : new Set([...activos].filter((modulo) => modulo !== MODULO_CUENTAS_POR_COBRAR));
  }

  /** Los activos de la cuenta, más la marca de las compras pagadas de la empresa. */
  private async deLaEmpresa(operador: Operador): Promise<ReadonlySet<string>> {
    const activos = await this.modulosActivos.activosPara(operador.cuentaId);
    if (!(await this.pagaComprasSinCuentasPorPagar(operador))) return activos;
    return new Set([...activos, COMPRAS_PAGADAS_SIN_CUENTAS_POR_PAGAR]);
  }
}
