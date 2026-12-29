import type { HallazgosDeLaBase } from '../aplicacion/puertos/consultas-de-cierre.js';

/** Lo que dice la base cuando no hay nada que señalar en un mes. */
export const SIN_HALLAZGOS_EN_LA_BASE: HallazgosDeLaBase = {
  conSaldosIniciales: false,
  recepcionesDeDocumentosAnulados: { cantidad: 0, referencias: [] },
  trasladosEnTransito: 0,
  lotesVencidos: 0,
  ajustesPorAprobar: 0,
  perdidasPorAprobar: { cantidad: 0, referencias: [] },
  conteosEnCurso: 0,
  sinConteoDelAno: false,
  faltantesPorFacturar: { cantidad: 0, referencias: [] },
  entradasSinPrecio: { cantidad: 0, referencias: [] },
  entradasSinFactura: { cantidad: 0, referencias: [], diasDeLaMasAntigua: 0 },
};
