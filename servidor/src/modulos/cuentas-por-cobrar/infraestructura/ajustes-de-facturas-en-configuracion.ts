import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { AjustesDeFacturas } from '../aplicacion/puertos/puertos-de-certificacion-de-venta.js';
import type { PlazoDeEmision } from '../dominio/plazo-de-emision.js';
import type { InteresSobreLoExento } from '../dominio/nota-de-venta.js';
import type { NitEnVentasMenores } from '../dominio/receptor-de-factura.js';

export class AjustesDeFacturasEnConfiguracion implements AjustesDeFacturas {
  async topeDeConsumidorFinalCentavos({ cuentaId, empresaId }: Operador): Promise<number> {
    const tope = await configuracion.lector.obtener('cuentas-por-cobrar.fel.tope_consumidor_final', {
      cuentaId,
      empresaId,
    });
    return Math.round(Number(tope) * 100);
  }

  async montoDeRebajaSinAutorizacionCentavos({ cuentaId, empresaId }: Operador): Promise<number> {
    const clave = 'cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion';
    const monto = await configuracion.lector.obtener(clave, { cuentaId, empresaId });
    return Math.round(Number(monto) * 100);
  }

  async diasParaConsumidorFinal({ cuentaId, empresaId }: Operador): Promise<number> {
    const clave = 'cuentas-por-cobrar.fel.dias_para_anular_consumidor_final';
    return (await configuracion.lector.obtener(clave, { cuentaId, empresaId })) as number;
  }

  async notasAConsumidorFinal({ cuentaId, empresaId }: Operador): Promise<boolean> {
    const clave = 'cuentas-por-cobrar.fel.notas_a_consumidor_final';
    return (await configuracion.lector.obtener(clave, { cuentaId, empresaId })) as boolean;
  }

  async identificacionDelSaldo({ cuentaId, empresaId }: Operador): Promise<'avisar' | 'exigir'> {
    const clave = 'cuentas-por-cobrar.devoluciones.identificacion_del_saldo';
    return (await configuracion.lector.obtener(clave, { cuentaId, empresaId })) as 'avisar' | 'exigir';
  }

  async interesSobreLoExento({ cuentaId, empresaId }: Operador): Promise<InteresSobreLoExento> {
    const clave = 'cuentas-por-cobrar.intereses.sobre_lo_exento';
    return (await configuracion.lector.obtener(clave, { cuentaId, empresaId })) as InteresSobreLoExento;
  }

  async nitEnVentasMenores({ cuentaId, empresaId }: Operador): Promise<NitEnVentasMenores> {
    const ajuste = await configuracion.lector.obtener('cuentas-por-cobrar.fel.nit_en_ventas_menores', {
      cuentaId,
      empresaId,
    });
    return ajuste as NitEnVentasMenores;
  }

  async plazoDeEmision({ cuentaId, empresaId }: Operador): Promise<PlazoDeEmision> {
    const destino = { cuentaId, empresaId };
    const diasDeAviso = await configuracion.lector.obtener('facturacion-fel.emision.dias_de_aviso', destino);
    const diasMaximos = await configuracion.lector.obtener('facturacion-fel.emision.dias_maximos', destino);
    return { diasDeAviso: diasDeAviso as number, diasMaximos: diasMaximos as number };
  }
}
