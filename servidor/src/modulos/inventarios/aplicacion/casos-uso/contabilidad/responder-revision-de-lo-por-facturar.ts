import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDeCierreDeModulo } from '../../../../core/contratos/contabilidad.contratos.js';
import { diasEntre } from '../../../dominio/fechas.js';
import type { EntradaPorFacturarAlCorte } from '../../puertos/lecturas-para-contabilidad.js';
import { corteDelPuente } from './corte-del-puente.js';
import type { DependenciasDeSaldosDeInventarios } from './responder-saldos-de-auxiliares.js';

const total = (entradas: readonly EntradaPorFacturarAlCorte[]): number =>
  Number(entradas.reduce((suma, { centavos }) => suma + centavos, 0n));

/**
 * Responde `contabilidad.revisar_cierre` con lo de «Me llegó» al final del mes: lo que sigue sin factura, lo anotado sin
 * precio y, pidiendo motivo, los proveedores que tienen a la vez compras sin recibir en el puente y mercadería sin ligar
 * (lo más probable es que falte ligarlas y la deuda esté dos veces). Quien no lo usa no oye nada.
 */
export class ResponderRevisionDeLoPorFacturar {
  constructor(private readonly dependencias: DependenciasDeSaldosDeInventarios) {}

  async ejecutar(operador: Operador, hasta: string): Promise<AvisoDeCierreDeModulo[]> {
    const entradas = await this.dependencias.lecturas.porFacturarAl(hasta);
    if (entradas.length === 0) return [];
    const verCostos = await this.dependencias.permisos.tiene(operador, 'inventarios.costos.ver');
    const sinFactura = entradas.filter(({ pendiente }) => pendiente);
    return [
      this.deLoSinFactura(sinFactura, { hasta, verCostos }),
      {
        codigo: 'entradas_sin_precio',
        etiqueta: 'Entradas anotadas sin precio, que no han entrado a la bodega',
        cantidad: entradas.filter(({ sinPrecio }) => sinPrecio).length,
        montoCentavos: null,
      },
      await this.delPuente(operador, hasta, sinFactura),
    ];
  }

  private deLoSinFactura(
    sinFactura: readonly EntradaPorFacturarAlCorte[],
    { hasta, verCostos }: { hasta: string; verCostos: boolean },
  ): AvisoDeCierreDeModulo {
    const dias = Math.max(0, ...sinFactura.map(({ fecha }) => diasEntre(fecha, hasta)));
    return {
      codigo: 'entradas_sin_factura',
      etiqueta: `Entradas de mercadería sin factura (la más antigua, hace ${dias} días)`,
      cantidad: sinFactura.length,
      montoCentavos: verCostos ? total(sinFactura) : null,
    };
  }

  private async delPuente(
    operador: Operador,
    hasta: string,
    sinFactura: readonly EntradaPorFacturarAlCorte[],
  ): Promise<AvisoDeCierreDeModulo> {
    const corte = await corteDelPuente(this.dependencias, operador, { fecha: hasta });
    const conPuente = new Set(await this.dependencias.lecturas.proveedoresConPuentePendiente(corte));
    const ambos = new Set(sinFactura.map((e) => e.proveedorId).filter((id) => conPuente.has(id)));
    return {
      codigo: 'compras_y_entradas_sin_ligar',
      nivel: 'pide_motivo',
      etiqueta:
        'Proveedores con compras sin recibir y mercadería sin factura a la vez (revise si falta ligar la factura)',
      cantidad: ambos.size,
      montoCentavos: null,
    };
  }
}
