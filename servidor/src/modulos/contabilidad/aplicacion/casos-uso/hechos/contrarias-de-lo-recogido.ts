import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import { desligado } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { candidatasDeLoRegistrado } from '../../../dominio/hechos/recogida-de-lo-registrado.js';
import { candidatasDeLaCompra } from '../../../dominio/hechos/reglas/libro-de-compras-recogida.js';
import type { Contraria, PorAnular } from './asentador-de-contraria.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { LineasEnLaPuente } from './lineas-en-la-puente.js';
import type { Recogido } from './lo-recogido-por-la-apertura.js';

/** La anulación que ya sabe armar su contraria y los eventos que pueden haber dejado lo recogido como está. */
const ALTAS_DE_CADA_ANULACION: Record<string, readonly string[]> = {
  'bancos.movimiento_anulado': ['bancos.movimiento_registrado', 'bancos.movimiento_corregido'],
  'bancos.movimiento_eliminado': [
    'bancos.movimiento_registrado',
    'bancos.movimiento_corregido',
    'bancos.transferencia_registrada',
  ],
  'bancos.transferencia_anulada': ['bancos.transferencia_registrada'],
  'cuentas-por-pagar.pago_anulado': ['cuentas-por-pagar.pago_registrado'],
  'cuentas-por-pagar.reintegro_anulado': ['cuentas-por-pagar.reintegro_registrado'],
  'cuentas-por-pagar.ajuste_anulado': ['cuentas-por-pagar.ajuste_registrado'],
  'cuentas-por-pagar.retiro_anulado': ['cuentas-por-pagar.retiro_registrado'],
  'cuentas-por-pagar.retiro_reabierto': ['cuentas-por-pagar.retiro_liquidado'],
  'caja-chica.comprobante_quitado': ['caja-chica.comprobante_asignado'],
  'caja-chica.cambio_de_monto_anulado': ['caja-chica.fondo_abierto', 'caja-chica.monto_del_fondo_cambiado'],
  'caja-chica.reposicion_anulada': ['caja-chica.reposicion_registrada'],
  'caja-chica.arqueo_anulado': ['caja-chica.arqueo_registrado'],
  'cuentas-por-liquidar.anticipo_anulado': ['cuentas-por-liquidar.anticipo_entregado'],
  'cuentas-por-liquidar.gasto_quitado': ['cuentas-por-liquidar.gasto_asignado'],
  'cultivos.jornales_anulados': ['cultivos.jornales_devengados'],
  'cultivos.costo_de_planilla_anulado': ['cultivos.costo_de_planilla_asignado'],
  'inventarios.documento_anulado': [
    'entrada_registrada',
    'salida_registrada',
    'salida_especial',
    'salida_por_venta',
    'devolucion_de_venta',
    'devolucion_a_proveedor',
    'ajuste_aprobado',
    'costo_ajustado',
    'devolucion_de_obra',
  ].map((nombre) => `inventarios.${nombre}`),
  'inventarios.deterioro_anulado': ['inventarios.deterioro_registrado', 'inventarios.deterioro_revertido'],
};

const ALTA_DE_LA_COMPRA = 'libro-de-compras.documento_registrado';

/** Elige cómo se quita cada cosa recogida por la apertura; `null` si ningún paso sabe todavía. */
export class ContrariasDeLoRecogido {
  private readonly puentes: LineasEnLaPuente;

  constructor(dependencias: DependenciasDeHechos) {
    this.puentes = new LineasEnLaPuente(dependencias);
  }

  de(anulando: Omit<PorAnular, 'fecha' | 'porRevisar'>, recogido: Recogido): Contraria | null {
    const { nombre } = anulando.evento;
    if (nombre === 'libro-de-compras.documento_anulado' && recogido.evento.nombre === ALTA_DE_LA_COMPRA)
      return this.deLaCompra(anulando, recogido);
    if (!ALTAS_DE_CADA_ANULACION[nombre]?.includes(recogido.evento.nombre)) return null;
    return deLoRegistrado(anulando, recogido);
  }

  private deLaCompra(anulando: Omit<PorAnular, 'fecha' | 'porRevisar'>, recogido: Recogido): Contraria {
    const datos = recogido.evento.datos as DatosDeDocumentoRegistrado;
    return {
      glosa: `Anulación de ${recogido.partidas[0]!.glosa}, ya incluida en la apertura`,
      destino: datos.destino,
      candidatas: async () => {
        const puenteDe = await this.puentes.de(datos.lineas, anulando);
        const periodoDeclarado = anulando.cancelacion.cancelacion.ajustes?.periodoDeclarado ?? false;
        return candidatasDeLaCompra(datos, { periodoDeclarado, puenteDe });
      },
    };
  }
}

function deLoRegistrado(
  { evento, cancelacion }: Omit<PorAnular, 'fecha' | 'porRevisar'>,
  recogido: Recogido,
): Contraria {
  const destino = evento.nombre.split('.')[0]!;
  const situacion = { destino, desligado: desligado(evento.nombre, evento.datos) };
  return {
    glosa: `${cancelacion.motivo}; la apertura ya lo incluía: ${recogido.partidas[0]!.glosa}`,
    destino,
    candidatas: () => Promise.resolve(candidatasDeLoRegistrado(recogido.partidas, situacion)),
  };
}
