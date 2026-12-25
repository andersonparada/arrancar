/** Una configuración con valor de fábrica que, aun sin estar pendiente, se decide al dar de alta. */
export interface ConfiguracionPorRevisar {
  claves: string[];
  texto: string;
  /** Solo se nombra si la cuenta tiene todos estos módulos. */
  modulos: string[];
}

const POR_REVISAR: ConfiguracionPorRevisar[] = [
  {
    claves: ['cultivos.jornales.origen', 'cultivos.jornales.origen_desde'],
    modulos: ['cultivos', 'planilla'],
    texto:
      'Si la mano de obra de las siembras se anota en «El día de la cuadrilla»: elija la planilla como origen de los jornales y ponga desde qué fecha.',
  },
  {
    claves: ['planilla.aprobacion.misma_persona'],
    modulos: ['planilla'],
    texto:
      'Aprobar la planilla que uno mismo calculó: déjelo en «No». Enciéndalo solo si la lleva una sola persona, con el motivo escrito.',
  },
  {
    claves: ['inventarios.ajustes.aprobar_lo_propio'],
    modulos: ['inventarios'],
    texto:
      'Aprobar el ajuste de inventario que uno mismo registró: déjelo en «No». Enciéndalo solo si lo lleva una sola persona, con el motivo escrito.',
  },
];

/** Las que aplican a una cuenta según sus módulos activos. */
export const configuracionesPorRevisar = (activos: ReadonlySet<string>): ConfiguracionPorRevisar[] =>
  POR_REVISAR.filter(({ modulos }) => modulos.every((modulo) => activos.has(modulo)));
