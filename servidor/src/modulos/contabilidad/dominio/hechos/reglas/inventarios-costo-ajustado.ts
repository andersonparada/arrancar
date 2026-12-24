import type {
  DatosComunes,
  PoliticaDelCostoEnEvento,
  RenglonDeEvento,
  RepartoAjustadoEnEvento,
} from '../../../../core/contratos/inventarios.contratos.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  LineaPlanificada,
  PartidaPlanificada,
  PlanDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import {
  cargo,
  corrigiendo,
  gastoDelConcepto,
  ORIGENES_DE_INVENTARIOS,
  ReglaDeInventarios,
  tipoDe,
} from './inventarios-comunes.js';
import { cuentaDelDestino, MODULOS_QUE_ASIENTAN_SU_SALIDA } from './inventarios-destinos.js';
import { planDeCambioDeCosto } from './inventarios-en-espera.js';
import { partesDelGasto, segunLaCompra, segunLaNota, type Cargo } from './inventarios-entradas.js';

type DatosDeCosto = DatosComunes &
  PoliticaDelCostoEnEvento & {
    documentoDeCompraId: string | null;
    moduloDeOrigen: string | null;
    repartos: RepartoAjustadoEnEvento[];
  };

interface Parte {
  renglon: RenglonDeEvento;
  reparto: RepartoAjustadoEnEvento;
  /** Toda la parte de la entrada, con su signo. */
  total: number;
}

type Contexto = { evento: EventoParaRegla; contexto: ContextoDeReglas };

const partesDe = ({ renglones, repartos }: DatosDeCosto): Parte[] =>
  repartos.map((reparto, indice) => ({
    renglon: renglones[indice]!,
    reparto,
    total: reparto.absorbidoCentavos + reparto.aResultadosCentavos,
  }));

/** Lo que se queda en bodega y lo que ya salió, cada uno a su cuenta. */
interface Destinos {
  evento: EventoParaRegla;
  ajuste: 'segun_destino' | 'costo_de_ventas';
  /** El documento del flete o la rebaja. */
  documentoId: string;
}

function lineasDelInventario({ reparto }: Parte, { evento, ajuste, documentoId }: Destinos): LineaPlanificada[] {
  const tipo = tipoDe(reparto.tipoDeInventario, evento);
  const salidas = (reparto.porSalida ?? []).map((salida) => {
    const cuenta = cuentaDelDestino(salida, { evento, ajuste });
    return cargo(corrigiendo(cuenta, [salida.documentoId, documentoId]), salida.montoCentavos);
  });
  const sinSalida = { rol: 'costo_de_ventas' as const, llave: tipoDe(reparto.tipoDeLaEntrada ?? tipo, evento) };
  return [
    cargo({ rol: 'inventario', llave: tipo }, reparto.absorbidoCentavos),
    ...salidas,
    cargo(corrigiendo(sinSalida, [documentoId]), reparto.sinSalidaCentavos ?? 0),
  ];
}

const estaEnElPuente = ({ lineaEnPuente }: RenglonDeEvento): boolean => lineaEnPuente !== false;

const puente = (total: number): LineaPlanificada => cargo({ rol: 'puente_compras_de_inventario' }, -total);

/** La contrapartida: el puente o el gasto que la factura (o la nota) ya había reconocido. */
function contrapartida(parte: Parte, evento: EventoParaRegla, alGasto?: Cargo): LineaPlanificada[] {
  const { renglon, total } = parte;
  if (estaEnElPuente(renglon)) return [puente(total)];
  const delRenglon = { ...renglon, costoCentavos: Math.abs(total) };
  if (alGasto) return alGasto(delRenglon, evento);
  const cuenta = gastoDelConcepto(renglon.conceptoDeGastoId, evento);
  return partesDelGasto(delRenglon, { lado: total > 0 ? 'haber' : 'debe', cuenta });
}

/** La factura (flete) o la nota (rebaja) que no fue al puente dice dónde quedó el gasto (A/B/C y C-3). */
function segunElDocumento(datos: DatosDeCosto, partes: readonly Parte[], evento: EventoParaRegla) {
  const { documentoDeCompraId } = datos;
  if (!documentoDeCompraId || partes.every(({ renglon }) => estaEnElPuente(renglon))) return undefined;
  const esRebaja = datos.clase === 'rebaja_de_costo';
  if (esRebaja) {
    return segunLaNota(documentoDeCompraId, (alGasto) =>
      partes.flatMap((parte) => contrapartida(parte, evento, alGasto)),
    );
  }
  const haber = partes.flatMap((parte) => contrapartida(parte, evento));
  return segunLaCompra({ documentoDeCompraId }, haber);
}

/** La partida del documento del reparto, que depende de dónde quedó su factura o su nota. */
function partidaDelReparto(
  datos: DatosDeCosto,
  { partes, lineas, evento }: { partes: readonly Parte[]; lineas: LineaPlanificada[]; evento: EventoParaRegla },
): PartidaPlanificada {
  const nombre = datos.clase === 'rebaja_de_costo' ? 'Rebaja' : 'Costo adicional';
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe(`${nombre} de inventario ${datos.numero}`),
    origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
    lineas: lineas.filter(({ debe, haber }) => debe || haber),
    segunElOrigen: segunElDocumento(datos, partes, evento),
  };
}

const importesDe = ({ repartos }: DatosDeCosto) => ({
  inventario: repartos.reduce((suma, r) => suma + r.absorbidoCentavos, 0),
  salidas: repartos.flatMap((r) =>
    (r.porSalida ?? []).map(({ activoFijoId, montoCentavos }) => ({ activoFijoId, monto: montoCentavos })),
  ),
  sinSalida: repartos.reduce((suma, r) => suma + (r.sinSalidaCentavos ?? 0), 0),
});

/** Un costo adicional o una rebaja: lo absorbido al inventario y lo ya salido a donde fue. */
export class ReglaDeCostoAjustado extends ReglaDeInventarios<DatosDeCosto> {
  readonly nombres = ['inventarios.costo_ajustado'] as const;

  protected planearDatos(datos: DatosDeCosto, { evento, contexto }: Contexto): PlanDeHecho {
    if (MODULOS_QUE_ASIENTAN_SU_SALIDA.includes(datos.moduloDeOrigen ?? '')) {
      return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    }
    const ajuste = datos.ajusteDeLoSalido ?? contexto.ajusteDeLoSalido;
    const partes = partesDe(datos);
    const lineas = partes.flatMap((parte) => [
      ...lineasDelInventario(parte, { evento, ajuste, documentoId: datos.documentoId }),
      ...contrapartida(parte, evento),
    ]);
    return planDeCambioDeCosto([partidaDelReparto(datos, { partes, lineas, evento })], {
      obrasEnUso: datos.obrasEnUso ?? [],
      clases: datos.repartos.flatMap((r) => (r.porSalida ?? []).map((salida) => salida.clase)),
      fecha: datos.fecha,
      importes: importesDe(datos),
    });
  }
}
