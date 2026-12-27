import '../../../../core/contratos/inventarios-restos.contratos.js';
import type { DatosDeCambioDeMarca } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import type { DatosDeRestoDeCompra, LineaDeResto } from '../../../../core/contratos/inventarios-restos.contratos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import type { RenglonDeEvento } from '../../../../core/contratos/inventarios.contratos.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import { fechaDeEfectoDeLaCompra } from './fecha-de-efecto-de-la-compra.js';
import { glosaDe } from './glosas.js';
import { segunLaNota } from './inventarios-entradas.js';
import { cuentaDelFaltante } from './inventarios-destinos.js';
import { cuentaDelGasto, esperandoLaCompra, partidaSegunLaCausa } from './libro-de-compras-marca.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';

const DESCARTADO = 'inventarios.resto_de_compra_descartado';
const DEVUELTO = 'inventarios.resto_de_compra_devuelto';
const PUENTE = 'puente_compras_de_inventario';

type Partida = Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen' | 'soloSiCambiaDeCuenta'>;
/** La partida del descarte y el documento del que sale; `null` si no mueve cuentas. */
type Salida = { partida: Partida; linea: LineaDeResto } | null;
type Lado = 'debe' | 'haber';

const enLado = (lado: Lado, monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });
const contrario = (lado: Lado): Lado => (lado === 'debe' ? 'haber' : 'debe');

/** La línea del resto como un cambio de marca que la saca (o la mete) al puente por el monto del resto. */
function comoCambio(datos: DatosDeRestoDeCompra, linea: LineaDeResto, hacia: boolean): DatosDeCambioDeMarca {
  return {
    empresaId: datos.empresaId,
    documentoId: linea.documentoId,
    lineaId: linea.lineaId,
    conceptoId: linea.conceptoId,
    esNotaDeCredito: linea.esNotaDeCredito,
    haciaElPuente: hacia,
    costoCentavos: datos.montoCentavos,
    ivaNoAcreditableCentavos: linea.ivaNoAcreditableCentavos,
    fecha: datos.fecha,
    documentoAfectadoId: linea.documentoAfectadoId,
    emisionDeLaFacturaAfectada: linea.emisionDeLaFacturaAfectada,
    estabaEnElPuente: linea.enPuente,
    causaDelDescarte: datos.causa === 'saldos_iniciales' ? 'saldos_iniciales' : null,
  };
}

/** El costo del monto en el gasto del concepto, con el IVA no acreditable aparte. */
function delGasto(datos: DatosDeRestoDeCompra, linea: LineaDeResto, lado: Lado): LineaPlanificada[] {
  const gasto = { rol: 'gasto_por_concepto' as const, llave: linea.conceptoId };
  const iva = linea.ivaNoAcreditableCentavos;
  return [
    { ...gasto, ...enLado(lado, datos.montoCentavos - iva) },
    { rol: 'iva_no_acreditable', ...enLado(lado, iva), alternativa: gasto },
  ];
}

/** «No llegará y no habrá nota»: a faltantes sin soporte, desde el puente o desde el gasto donde estuviera. */
function sinSoporte(datos: DatosDeRestoDeCompra, linea: LineaDeResto): Partida {
  const monto = datos.montoCentavos;
  const faltante = { ...cuentaDelFaltante(false), ...enLado('debe', monto) };
  if (linea.enPuente) {
    const lineas = [faltante, { rol: PUENTE, ...enLado('haber', monto) } satisfies LineaPlanificada];
    return esperandoLaCompra(comoCambio(datos, linea, false), { lineas });
  }
  return {
    lineas: [faltante, ...delGasto(datos, linea, 'haber')],
    segunElOrigen: {
      origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: linea.documentoId },
      ejercicioAnterior: [{ ...RECUPERACION_DE_COSTOS, ...enLado('haber', monto) }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', ...enLado('haber', monto) }],
    },
  };
}

/** Una línea sola: gasto, saldos iniciales o sin soporte. Sin partida si el costo ya está donde debe quedar. */
function deUnaLinea(datos: DatosDeRestoDeCompra, contexto: ContextoDeReglas): Salida {
  const linea = datos.lineas[0]!;
  if (datos.causa === 'sin_soporte') return { linea, partida: sinSoporte(datos, linea) };
  if (datos.causa === 'gasto' && !linea.enPuente) return null;
  const cambio = comoCambio(datos, linea, false);
  const causa = datos.causa === 'gasto' ? 'gasto' : 'saldos_iniciales';
  const partida = partidaSegunLaCausa({ ...cambio, causaDelDescarte: causa }, cuentaDelGasto(cambio, contexto));
  return { linea, partida };
}

/** La factura fue al puente y la nota abonó el gasto: se carga lo que la nota abonó y se abona el puente. */
function notaEnGasto(datos: DatosDeRestoDeCompra, nota: LineaDeResto): Partida {
  const debe = delGasto(datos, nota, 'debe');
  const puente: LineaPlanificada = { rol: PUENTE, ...enLado('haber', datos.montoCentavos) };
  return {
    lineas: [...debe, puente],
    segunElOrigen: segunLaNota(nota.documentoId, (cargo) =>
      cargo(
        {
          costoCentavos: datos.montoCentavos,
          ivaNoAcreditableCentavos: nota.ivaNoAcreditableCentavos,
          conceptoDeGastoId: nota.conceptoId,
        } as RenglonDeEvento,
        { nombre: DESCARTADO } as EventoParaRegla,
      ),
    ),
  };
}

/** Las dos líneas se cancelan entre sí; solo hay partida si una está en el puente y la otra en el gasto. */
function compensacion(datos: DatosDeRestoDeCompra, contexto: ContextoDeReglas): Salida {
  const [factura, nota] = datos.lineas as [LineaDeResto, LineaDeResto];
  if (factura.enPuente === nota.enPuente) return null;
  if (factura.enPuente) return { linea: nota, partida: notaEnGasto(datos, nota) };
  const cambio = comoCambio(datos, factura, true);
  return { linea: factura, partida: partidaSegunLaCausa(cambio, cuentaDelGasto(cambio, contexto)) };
}

function salidaDe(datos: DatosDeRestoDeCompra, contexto: ContextoDeReglas): Salida {
  if (datos.montoCentavos <= 0) return null;
  return datos.causa === 'nota_de_credito' ? compensacion(datos, contexto) : deUnaLinea(datos, contexto);
}

const GLOSAS = {
  nota_de_credito: 'Resto de compra cubierto por nota de crédito',
  gasto: 'Resto de compra llevado al gasto',
  saldos_iniciales: 'Resto de compra que ya está en los saldos iniciales',
  sin_soporte: 'Resto de compra que no llegará',
} as const;

const origenDe = ({ documentoId }: LineaDeResto) => ({ modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId });

/** Si la salida no llegó a contabilizarse por ser anterior al inicio, lo devuelto entra al puente contra la transitoria. */
const contraLaTransitoria = (delPuente: Lado, monto: number): LineaPlanificada[] => [
  { rol: PUENTE, ...enLado(contrario(delPuente), monto) },
  { rol: 'apertura_por_regularizar', ...enLado(delPuente, monto) },
];

/**
 * La partida de la devolución: la del descarte al revés. `lado` es el que fue a resultados (el contrario del puente);
 * sin puente en la partida, los dos.
 */
function vuelta(datos: DatosDeRestoDeCompra, { partida, linea }: NonNullable<Salida>) {
  const puente = partida.lineas.find(({ rol }) => rol === PUENTE);
  const delPuente: Lado | null = puente ? (puente.debe > 0 ? 'debe' : 'haber') : null;
  const lado = delPuente ? contrario(delPuente) : ('ambos' as const);
  const sinPartida = delPuente ? contraLaTransitoria(delPuente, datos.montoCentavos) : null;
  return {
    lineas: [],
    inversaDe: {
      origen: origenDe(linea),
      salida: { evento: DESCARTADO, llave: 'descarteId' as const, valor: datos.descarteId },
      clave: datos.descarteId,
      compra: { documentoId: linea.documentoId, lineaId: linea.lineaId, esNota: linea.esNotaDeCredito },
      decideLaFecha: false,
      lado,
      sinPartida,
    },
  };
}

/**
 * El resto de una línea que nunca llegó sale del puente (o del gasto) a la cuenta de su causa, y devolverlo deshace la
 * partida que hubo. Es accesoria de la compra o de la nota: no es su alta.
 */
export class ReglaDeRestoDeCompra implements ReglaDeHecho {
  readonly nombres = [DESCARTADO, DEVUELTO] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    if (evento.version > 1) throw new VersionNoSoportada(evento.nombre, evento.version);
    const datos = datosDelEvento<DatosDeRestoDeCompra>(evento);
    const fechaDelHecho = fechaDeEfectoDeLaCompra(datos.fecha, contexto.inicioDeLaEmpresa);
    const salida = salidaDe(datos, contexto);
    if (!salida) return { tipo: 'sin_partida', fechaDelHecho };
    const devuelto = evento.nombre === DEVUELTO;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho,
        glosa: glosaDe(devuelto ? 'Resto de compra devuelto a la bandeja' : GLOSAS[datos.causa]),
        origen: origenDe(salida.linea),
        accesoria: true,
        ...(devuelto ? vuelta(datos, salida) : salida.partida),
      },
    };
  }
}
