import { catalogoDeReglasDeContabilizacion } from '../reglas-de-contabilizacion.js';
import type { ContextoDeReglas, EventoParaRegla, PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';

/** Lo que comparten las pruebas de las reglas del costo que cambia (CT-INV-b). */
export const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

export const planDe = (nombre: string, datos: object, version = 2): PlanDeHecho => {
  const evento: EventoParaRegla = {
    id: 'ev',
    nombre: `inventarios.${nombre}`,
    version,
    datos: { empresaId: 'e', documentoId: 'd', numero: 7, fecha: '2026-03-01', ...datos },
    ocurridoEn: new Date('2026-03-01T12:00:00Z'),
  };
  return catalogoDeReglasDeContabilizacion().de(evento.nombre)!.planear(evento, contexto);
};

export const partidasDe = (plan: PlanDeHecho): PartidaPlanificada[] => {
  if (plan.tipo === 'partidas' || plan.tipo === 'en_espera') return plan.partidas;
  return plan.tipo === 'partida' ? [plan.partida] : [];
};

/** «rol:llave debe/haber» de cada línea de una partida. */
export const lineas = (partida: PartidaPlanificada) =>
  partida.lineas.map((l) => `${l.rol}:${l.llave ?? ''} ${l.debe}/${l.haber}`);

export const salida = (cambios: object = {}) => ({
  movimientoId: 'm',
  documentoId: 'doc-salida',
  clase: 'salida_por_consumo',
  fecha: '2026-02-10',
  tipoDeInventario: 'suministros',
  destino: 'gasto',
  causa: null,
  conSoporte: null,
  conceptoDeGastoId: 'k',
  localidadId: null,
  departamentoId: null,
  activoFijoId: null,
  moduloDeOrigen: null,
  ...cambios,
});

export const flete = (porSalida: object[], cambios: object = {}) =>
  planDe('costo_ajustado', {
    clase: 'costo_adicional',
    documentoDeCompraId: 'factura',
    moduloDeOrigen: null,
    ajusteDeLoSalido: 'segun_destino',
    renglones: [{ tipoDeInventario: 'suministros', lineaEnPuente: true, costoCentavos: 600 }],
    repartos: [
      {
        movimientoDeEntradaId: 'e',
        absorbidoCentavos: 600,
        aResultadosCentavos: 400,
        tipoDeInventario: 'suministros',
        porSalida,
        sinSalidaCentavos: 0,
      },
    ],
    ...cambios,
  });

export const recalculo = (datos: object) =>
  planDe('costo_recalculado', { recalculoId: 'r', diferencias: [], repartos: [], arrastres: [], ...datos });

export const diferencia = (cambios: object) => ({
  ...salida(),
  diferenciaCentavos: 80,
  residuoCentavos: 0,
  ...cambios,
});
