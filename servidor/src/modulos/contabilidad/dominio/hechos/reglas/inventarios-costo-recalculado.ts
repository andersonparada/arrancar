import type {
  ArrastreEnEvento,
  DiferenciaDeRepartoEnEvento,
  DiferenciaDeSalidaEnEvento,
  PoliticaDelCostoEnEvento,
} from '../../../../core/contratos/inventarios.contratos.js';
import type { ContextoDeReglas, EventoParaRegla, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { cargo, corrigiendo, ORIGENES_DE_INVENTARIOS, ReglaDeInventarios, tipoDe } from './inventarios-comunes.js';
import { cuentaDelDestino, MODULOS_QUE_ASIENTAN_SU_SALIDA } from './inventarios-destinos.js';
import { planDeCambioDeCosto } from './inventarios-en-espera.js';

type DatosDeRecalculo = PoliticaDelCostoEnEvento & {
  fecha: string;
  recalculoId: string;
  diferencias: DiferenciaDeSalidaEnEvento[];
  repartos: DiferenciaDeRepartoEnEvento[];
  arrastres?: ArrastreEnEvento[];
};

type Ajuste = 'segun_destino' | 'costo_de_ventas';

const inventarioDe = (tipo: string) => ({ rol: 'inventario' as const, llave: tipo });
const ventasDe = (tipo: string) => ({ rol: 'costo_de_ventas' as const, llave: tipo });

/** La partida accesoria de un documento: junta las líneas de todo lo que cambió en él. */
function porDocumento<Cambio extends { documentoId: string; fecha?: string }>(
  cambios: readonly Cambio[],
  lineasDe: (cambio: Cambio) => PartidaPlanificada['lineas'],
): PartidaPlanificada[] {
  const partidas = new Map<string, PartidaPlanificada>();
  for (const cambio of cambios) {
    const lineas = lineasDe(cambio).filter(({ debe, haber }) => debe || haber);
    const partida = partidas.get(cambio.documentoId) ?? {
      fechaDelHecho: cambio.fecha!,
      glosa: glosaDe('Recálculo del costo de inventario'),
      origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: cambio.documentoId },
      accesoria: true,
      lineas: [],
    };
    partidas.set(cambio.documentoId, { ...partida, lineas: [...partida.lineas, ...lineas] });
  }
  return [...partidas.values()];
}

/** Lo que cambió el costo propio de una salida (sin la opción de la empresa) o de una devolución. */
function lineasDeLaDiferencia(d: DiferenciaDeSalidaEnEvento, evento: EventoParaRegla) {
  const tipo = tipoDe(d.tipoDeInventario, evento);
  const monto = d.diferenciaCentavos + d.residuoCentavos;
  const propia = (cuenta: Parameters<typeof corrigiendo>[0]) => corrigiendo(cuenta, [d.documentoId]);
  if (d.tipoOriginal) {
    return [cargo(inventarioDe(tipo), monto), cargo(propia(ventasDe(tipoDe(d.tipoOriginal, evento))), -monto)];
  }
  const destino = cuentaDelDestino(d, { evento, ajuste: 'segun_destino' });
  return [cargo(propia(destino), monto), cargo(inventarioDe(tipo), -monto)];
}

interface PoliticasDelReparto {
  evento: EventoParaRegla;
  ajuste: Ajuste;
  producido: ContextoDeReglas['ajusteDeLoProducido'];
}

/** El cambio de un reparto: lo absorbido contra lo que ahora les toca a las salidas. */
function lineasDelReparto(r: DiferenciaDeRepartoEnEvento, { evento, ajuste, producido }: PoliticasDelReparto) {
  const tipo = tipoDe(r.tipoDeInventario, evento);
  const salidas = (r.porSalida ?? []).map((salida) => {
    const cuenta = cuentaDelDestino(salida, {
      ...{ evento, ajuste, ajusteDeLoProducido: producido },
      moduloQueAjusta: r.moduloDeOrigen ?? undefined,
    });
    return cargo(corrigiendo(cuenta, [salida.documentoId, r.documentoId]), salida.montoCentavos);
  });
  const sinSalida = corrigiendo(ventasDe(tipoDe(r.tipoDeLaEntrada ?? tipo, evento)), [r.documentoId]);
  return [
    cargo(inventarioDe(tipo), r.diferenciaAbsorbidoCentavos),
    ...salidas,
    cargo(sinSalida, r.sinSalidaCentavos ?? 0),
  ];
}

/** La existencia que cambió de tipo de inventario. */
function partidaDelArrastre(
  recalculoId: string,
  arrastre: ArrastreEnEvento,
  evento: EventoParaRegla,
): PartidaPlanificada {
  const { deTipo, aTipo, fecha, diferenciaCentavos } = arrastre;
  return {
    fechaDelHecho: fecha,
    glosa: glosaDe('Cambio de tipo de inventario al recalcular'),
    origen: { modulo: 'inventarios.recalculos', documentoId: recalculoId },
    lineas: [
      cargo(inventarioDe(tipoDe(aTipo, evento)), diferenciaCentavos),
      cargo(inventarioDe(tipoDe(deTipo, evento)), -diferenciaCentavos),
    ],
  };
}

/** Las salidas que asienta su módulo no se repiten aquí, y un traslado no cambia de cuenta. */
const propias = (diferencias: readonly DiferenciaDeSalidaEnEvento[]) =>
  diferencias.filter(
    (d) => !MODULOS_QUE_ASIENTAN_SU_SALIDA.includes(d.moduloDeOrigen ?? '') && d.clase !== 'salida_de_traslado',
  );

const clasesDe = ({ diferencias, repartos }: DatosDeRecalculo): string[] => [
  ...diferencias.map((d) => d.clase),
  ...repartos.flatMap((r) => (r.porSalida ?? []).map((salida) => salida.clase)),
];

const importesDe = ({ diferencias, repartos }: DatosDeRecalculo) => ({
  inventario: repartos.reduce((suma, r) => suma + r.diferenciaAbsorbidoCentavos, 0),
  salidas: [
    ...propias(diferencias).map((d) => ({ activoFijoId: d.activoFijoId, monto: d.diferenciaCentavos })),
    ...repartos.flatMap((r) =>
      (r.porSalida ?? []).map(({ activoFijoId, montoCentavos }) => ({ activoFijoId, monto: montoCentavos })),
    ),
  ],
  sinSalida: repartos.reduce((suma, r) => suma + (r.sinSalidaCentavos ?? 0), 0),
});

/** El recálculo corrige las partidas de las salidas y los repartos ya registrados, cada una en su documento. */
export class ReglaDeCostoRecalculado extends ReglaDeInventarios<DatosDeRecalculo> {
  readonly nombres = ['inventarios.costo_recalculado'] as const;

  protected planearDatos(
    datos: DatosDeRecalculo,
    { evento, contexto }: { evento: EventoParaRegla; contexto: ContextoDeReglas },
  ): PlanDeHecho {
    const ajuste = datos.ajusteDeLoSalido ?? contexto.ajusteDeLoSalido;
    const producido = datos.ajusteDeLoProducido ?? contexto.ajusteDeLoProducido;
    const partidas = [
      ...porDocumento(propias(datos.diferencias), (d) => lineasDeLaDiferencia(d, evento)),
      ...porDocumento(datos.repartos, (r) => lineasDelReparto(r, { evento, ajuste, producido })),
      ...(datos.arrastres ?? []).map((arrastre) => partidaDelArrastre(datos.recalculoId, arrastre, evento)),
    ];
    const obrasEnUso = datos.obrasEnUso ?? [];
    const cambio = { obrasEnUso, clases: clasesDe(datos), fecha: datos.fecha, importes: importesDe(datos) };
    return planDeCambioDeCosto(partidas, cambio);
  }
}
