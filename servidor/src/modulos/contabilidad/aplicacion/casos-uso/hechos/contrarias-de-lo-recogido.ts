import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import { desligado, REAPERTURA_DE_ANTICIPO } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import {
  candidatasDeLoRegistrado,
  candidatasDelBancoAlReabrir,
} from '../../../dominio/hechos/recogida-de-lo-registrado.js';
import { candidatasDeLaCompra } from '../../../dominio/hechos/reglas/libro-de-compras-recogida.js';
import { candidatasDePlanilla } from '../../../dominio/hechos/reglas/planilla-recogida.js';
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
  'libro-de-compras.pago_anulado': ['libro-de-compras.pago_registrado', 'libro-de-compras.pago_aclarado'],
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
  [REAPERTURA_DE_ANTICIPO]: ['cuentas-por-liquidar.anticipo_liquidado'],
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
    'entrada_por_facturar_registrada',
    'devolucion_por_facturar',
    'baja_por_facturar',
  ].map((nombre) => `inventarios.${nombre}`),
  'inventarios.entrada_desligada': ['inventarios.entrada_facturada'],
  'inventarios.baja_por_facturar_deshecha': ['inventarios.baja_por_facturar'],
  'inventarios.deterioro_anulado': ['inventarios.deterioro_registrado', 'inventarios.deterioro_revertido'],
  'produccion.orden_anulada': ['produccion.orden_terminada', 'produccion.insumos_recalculados'],
  'produccion.actualizacion_anulada': ['produccion.costos_actualizados'],
  'produccion.correccion_de_peso_anulada': ['produccion.correccion_de_peso_aprobada'],
  // La condonación no está: nunca tuvo partida.
  'planilla.planilla_anulada': ['planilla.planilla_aprobada'],
  'planilla.pago_anulado': ['planilla.pago_registrado'],
  'planilla.retiro_anulado': ['planilla.retiro_abierto'],
  'planilla.anticipo_anulado': ['planilla.anticipo_pagado'],
  'planilla.abono_anulado': ['planilla.abono_registrado'],
  'planilla.reintegro_anulado': ['planilla.reintegro_registrado'],
  'planilla.deuda_anulada': ['planilla.deuda_registrada'],
  'planilla.pago_de_declaracion_anulado': ['planilla.declaracion_pagada'],
  'planilla.ajuste_minimo_anulado': ['planilla.ajuste_minimo_registrado'],
  'planilla.pago_de_isr_anulado': ['planilla.isr_retenido_pagado'],
  'planilla.pago_de_retencion_anulado': ['planilla.retencion_pagada'],
  'planilla.reasignacion_de_retencion_quitada': ['planilla.retencion_reasignada'],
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
    if (nombre.startsWith('planilla.')) return deLaPlanilla(anulando, recogido);
    // Reabierta antes de armar, la apertura no trae la liquidación: solo el movimiento del banco (CT-ORI-r2b).
    const soloElBanco = nombre === REAPERTURA_DE_ANTICIPO && !despuesDeArmar(anulando.evento, anulando.contexto);
    return soloElBanco ? delBancoAlReabrir(anulando, recogido) : deLoRegistrado(anulando, recogido);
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

function deLaPlanilla(
  { evento, contexto, cancelacion }: Omit<PorAnular, 'fecha' | 'porRevisar'>,
  recogido: Recogido,
): Contraria {
  const anulacion = {
    evento,
    despuesDeArmar: despuesDeArmar(evento, contexto),
    registradoTarde: recogido.registradoTarde ?? false,
  };
  return {
    glosa: `${cancelacion.motivo}; la apertura ya lo incluía: ${recogido.partidas[0]!.glosa}`,
    destino: 'planilla',
    candidatas: () => Promise.resolve(candidatasDePlanilla(recogido.partidas, anulacion)),
  };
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

function delBancoAlReabrir({ cancelacion }: Omit<PorAnular, 'fecha' | 'porRevisar'>, recogido: Recogido): Contraria {
  const destino = REAPERTURA_DE_ANTICIPO.split('.')[0]!;
  const situacion = { destino, desligado: false };
  return {
    glosa: `${cancelacion.motivo}; la apertura trae su depósito o reembolso: ${recogido.partidas[0]!.glosa}`,
    destino,
    candidatas: () => Promise.resolve(candidatasDelBancoAlReabrir(recogido.partidas, situacion)),
  };
}
