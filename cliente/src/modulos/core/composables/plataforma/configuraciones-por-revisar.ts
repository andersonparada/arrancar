import { PASOS_ENTRE_MODULOS } from '@/modulos/pasos-de-alta';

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
  ...PASOS_ENTRE_MODULOS,
  {
    claves: ['planilla.aprobacion.misma_persona'],
    modulos: ['planilla'],
    texto:
      '¿Una sola persona lleva y aprueba la planilla? Si es el dueño o representante legal, póngalo en «Sí» y escriba el motivo: sin esto no podrá aprobar lo que él mismo calcule o atienda. Si hay dos personas, déjelo en «No»: una la prepara y la otra la aprueba.',
  },
  {
    claves: ['cuentas-por-cobrar.cobros.tope_directo'],
    modulos: ['cuentas-por-cobrar'],
    texto:
      'Hasta qué monto puede cobrar en efectivo una persona sola, sin caja con turno. Viene en Q0.00: así cada cobro pide a otra persona. La dueña lo fija en «Controles de ventas y caja», antes de crear a otra persona con acceso total.',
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
