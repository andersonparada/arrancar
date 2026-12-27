import type { DatosDeCambioDeMarca } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { fechaDeEfectoDeLaCompra } from './fecha-de-efecto-de-la-compra.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';
import { glosaDe } from './glosas.js';
import { esDeEjercicioCerrado } from './libro-de-compras-lineas.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';

const EVENTO = 'libro-de-compras.marca_de_inventario_cambiada';

export type CuentaDelGasto = Pick<LineaPlanificada, 'rol' | 'llave'>;
type Lado = 'debe' | 'haber';
type Partida = Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen' | 'soloSiCambiaDeCuenta'>;

const MOTIVO_DE_COMPRA_CONTADA_Y_EN_LA_APERTURA =
  'La apertura ya trae esta compra y su mercadería también está en los saldos iniciales: revise que su partida de apertura no la tenga además como gasto.';

const contrario = (lado: Lado): Lado => (lado === 'debe' ? 'haber' : 'debe');
const enLado = (lado: Lado, monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });

/** El gasto de la línea, separando el IVA no acreditable a su cuenta como lo hizo la compra. */
function lineasDelGasto(
  datos: DatosDeCambioDeMarca,
  { lado, gasto }: { lado: Lado; gasto: CuentaDelGasto },
): LineaPlanificada[] {
  const { costoCentavos, ivaNoAcreditableCentavos } = datos;
  return [
    { ...gasto, ...enLado(lado, costoCentavos - ivaNoAcreditableCentavos) },
    { rol: 'iva_no_acreditable', ...enLado(lado, ivaNoAcreditableCentavos), alternativa: gasto },
  ];
}

const lineaDelPuente = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'puente_compras_de_inventario',
  ...enLado(lado, monto),
});

/** La cuenta que tocó al registrarse: en una nota sobre una factura de un ejercicio cerrado, otros ingresos. */
export function cuentaDelGasto(datos: DatosDeCambioDeMarca, contexto: ContextoDeReglas): CuentaDelGasto {
  const { emisionDeLaFacturaAfectada: fechaEmision, documentoAfectadoId: documentoId } = datos;
  const factura = fechaEmision ? { documentoId, fechaEmision } : null;
  const cerrado = datos.esNotaDeCredito && esDeEjercicioCerrado(factura, contexto);
  return cerrado ? RECUPERACION_DE_COSTOS : { rol: 'gasto_por_concepto', llave: datos.conceptoId };
}

/** Desde el puente la línea queda como la de una compra que nunca se marcó; no depende de cuándo fue la compra. */
function desdeElPuente(datos: DatosDeCambioDeMarca, gasto: CuentaDelGasto): Partida {
  const lado: Lado = datos.esNotaDeCredito ? 'haber' : 'debe';
  return {
    lineas: [...lineasDelGasto(datos, { lado, gasto }), lineaDelPuente(contrario(lado), datos.costoCentavos)],
  };
}

/** Dónde busca el origen de lo que se había cargado: la compra o el último cambio de marca de la línea. */
const origenDe = ({ documentoId, lineaId }: DatosDeCambioDeMarca) => ({
  origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId },
  cambioPrevio: { evento: EVENTO, llave: 'lineaId', valor: lineaId },
});

/**
 * Una nota de crédito pasa al puente: devuelve al gasto lo que abonó. Si abonó la recuperación de costos (su factura era
 * de un año cerrado) sale de ahí; si quedó en un año anterior, al gasto, con aviso.
 */
function notaHaciaElPuente(datos: DatosDeCambioDeMarca): Partida {
  const gasto = { rol: 'gasto_por_concepto' as const, llave: datos.conceptoId };
  return {
    lineas: [...lineasDelGasto(datos, { lado: 'debe', gasto }), lineaDelPuente('haber', datos.costoCentavos)],
    segunElOrigen: {
      ...origenDe(datos),
      lado: 'debe',
      siElOrigenAbono: {
        ...RECUPERACION_DE_COSTOS,
        lineas: lineasDelGasto(datos, { lado: 'debe', gasto: RECUPERACION_DE_COSTOS }),
      },
      ejercicioAnterior: lineasDelGasto(datos, { lado: 'debe', gasto }),
      avisoDeEjercicioAnterior: 'nota_de_ejercicio_anterior',
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', ...enLado('debe', datos.costoCentavos) }],
    },
  };
}

/**
 * Hacia el puente se saca del gasto lo que se había cargado: si eso fue en un ejercicio anterior, va a otros ingresos, y
 * si lo recogió la apertura, a la transitoria (regla A/B/C). Si antes se había quitado la marca, se compara con ese
 * cambio y no con la compra. En una nota de crédito, al revés.
 */
function haciaElPuente(datos: DatosDeCambioDeMarca, gasto: CuentaDelGasto): Partida {
  if (datos.esNotaDeCredito) return notaHaciaElPuente(datos);
  const { costoCentavos: monto } = datos;
  return {
    lineas: [lineaDelPuente('debe', monto), ...lineasDelGasto(datos, { lado: 'haber', gasto })],
    segunElOrigen: {
      ...origenDe(datos),
      ejercicioAnterior: [{ ...RECUPERACION_DE_COSTOS, ...enLado('haber', monto) }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', ...enLado('haber', monto) }],
    },
  };
}

const lineaPorRegularizar = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'apertura_por_regularizar',
  ...enLado(lado, monto),
});

/** En una factura, ese lado; en una nota de crédito, el contrario. */
const segunElDocumento = ({ esNotaDeCredito }: DatosDeCambioDeMarca, lado: Lado): Lado =>
  esNotaDeCredito ? contrario(lado) : lado;

/** Entre la transitoria y el puente, por el costo completo: al descartar carga la transitoria y al devolver, al revés. */
function entreSaldosYPuente(datos: DatosDeCambioDeMarca): Partida {
  const lado = segunElDocumento(datos, datos.haciaElPuente ? 'haber' : 'debe');
  const saldos = lineaPorRegularizar(lado, datos.costoCentavos);
  const puente = lineaDelPuente(contrario(lado), datos.costoCentavos);
  return { lineas: datos.haciaElPuente ? [puente, saldos] : [saldos, puente] };
}

/**
 * La línea del puente queda igual, pero la partida espera a la de la compra (o al cambio anterior de la línea): sin eso,
 * el descarte o la devolución se adelantan y el puente no llega a cero.
 */
export function esperandoLaCompra(datos: DatosDeCambioDeMarca, partida: Partida): Partida {
  const puente = partida.lineas.find(({ rol }) => rol === 'puente_compras_de_inventario')!;
  const lado: Lado = puente.debe > 0 ? 'debe' : 'haber';
  return {
    ...partida,
    segunElOrigen: { ...origenDe(datos), lado, ejercicioAnterior: [puente], recogidoPorLaApertura: [puente] },
  };
}

const conLaTransitoria = (linea: LineaPlanificada): LineaPlanificada =>
  linea.rol === 'puente_compras_de_inventario' ? { ...linea, rol: 'apertura_por_regularizar' } : linea;

/**
 * La línea ya está en los saldos iniciales pero su costo había ido al gasto (registrada con Inventarios apagado): es la
 * misma partida que la pasa al puente, con la transitoria en su lugar. Recogida por la apertura se compensa sola.
 */
function delGastoALosSaldos(datos: DatosDeCambioDeMarca, gasto: CuentaDelGasto): Partida {
  const { lineas, segunElOrigen } = haciaElPuente(datos, gasto);
  return {
    lineas: lineas.map(conLaTransitoria),
    segunElOrigen: { ...segunElOrigen!, motivoSiLaRecogioLaApertura: MOTIVO_DE_COMPRA_CONTADA_Y_EN_LA_APERTURA },
    soloSiCambiaDeCuenta: true,
  };
}

/** Las siete filas de INV-5d: dónde estaba el costo y la causa del descarte dicen qué cuentas se mueven. */
export function partidaSegunLaCausa(datos: DatosDeCambioDeMarca, gasto: CuentaDelGasto): Partida {
  const { haciaElPuente: hacia, causaDelDescarte: causa, estabaEnElPuente = true } = datos;
  if (causa === 'saldos_iniciales') {
    if (!hacia && !estabaEnElPuente) return delGastoALosSaldos(datos, gasto);
    return esperandoLaCompra(datos, entreSaldosYPuente(datos));
  }
  if (hacia) return haciaElPuente(datos, gasto);
  const alGasto = desdeElPuente(datos, gasto);
  return causa === 'gasto' ? esperandoLaCompra(datos, alGasto) : alGasto;
}

function glosaDelCambio({ haciaElPuente: hacia, causaDelDescarte }: DatosDeCambioDeMarca): string {
  if (hacia) return glosaDe('Compra pasada a inventario');
  const contada = causaDelDescarte === 'saldos_iniciales';
  return glosaDe(contada ? 'Compra que ya está en los saldos iniciales' : 'Compra sacada de inventario');
}

/** Inventarios quitó o volvió a poner la marca a una línea: su costo se reclasifica entre el gasto y el puente. */
export class ReglaDeMarcaDeInventarioCambiada implements ReglaDeHecho {
  readonly nombres = [EVENTO] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    if (evento.version > 1) throw new VersionNoSoportada(evento.nombre, evento.version);
    const datos = datosDelEvento<DatosDeCambioDeMarca>(evento);
    const fechaDelHecho = fechaDeEfectoDeLaCompra(datos.fecha, contexto.inicioDeLaEmpresa);
    if (datos.costoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho };
    const gasto = cuentaDelGasto(datos, contexto);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho,
        glosa: glosaDelCambio(datos),
        origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoId },
        accesoria: true,
        ...partidaSegunLaCausa(datos, gasto),
      },
    };
  }
}
