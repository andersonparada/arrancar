import type { FotoFiscalDelEjercicio } from './foto-fiscal-del-ejercicio.js';
import { montoEnTexto } from './saldo-legible.js';
import { situacionDeRetiros, type CuentaDeRetiros } from './retiros-del-ejercicio.js';
import type { HallazgoDeCierre } from './revision-de-cierre.js';

export interface DatosDeHallazgosDelEjercicio {
  foto: FotoFiscalDelEjercicio;
  /** La utilidad es positiva. */
  resultadoCentavos: number;
  isrCentavos: number;
  capitalId: string | null;
  retiros: CuentaDeRetiros | null;
  /** Lo registrado en un año posterior que es de hechos de este. */
  registradosDespues: { cantidad: number; totalCentavos: number };
}

const REGIMENES_DE_IVA_DE_CUOTA = [
  'pequeno_contribuyente',
  'pequeno_contribuyente_electronico',
  'primario_pecuario',
  'contribuyente_agropecuario',
];

const hallazgo = (codigo: string, nivel: HallazgoDeCierre['nivel'], mensaje: string): HallazgoDeCierre => ({
  codigo,
  nivel,
  mensaje,
});

function delImpuesto({ foto, resultadoCentavos, isrCentavos }: DatosDeHallazgosDelEjercicio): HallazgoDeCierre[] {
  if (!foto.huboUtilidades || isrCentavos !== 0 || resultadoCentavos === 0) return [];
  if (resultadoCentavos < 0) {
    return [hallazgo('perdida_sin_isr', 'aviso', 'Puede haber impuesto por gastos no deducibles.')];
  }
  return [
    hallazgo(
      'utilidad_sin_isr',
      'pide_motivo',
      'No se ha registrado el impuesto sobre la renta del año y hay ganancia.',
    ),
  ];
}

function delRegimen({ foto }: DatosDeHallazgosDelEjercicio): HallazgoDeCierre[] {
  if (foto.tipoDePersona === null) {
    return [
      hallazgo('sin_datos_fiscales', 'pide_motivo', 'No sabemos el régimen. El resultado irá a Resultados acumulados.'),
    ];
  }
  const deCuota = REGIMENES_DE_IVA_DE_CUOTA.includes(foto.regimenIva ?? '');
  if (!deCuota && foto.regimenIsr !== 'opcional_simplificado') return [];
  return [hallazgo('impuesto_de_diciembre', 'aviso', 'Revise que el impuesto de diciembre esté registrado.')];
}

/** Qué se dice de los retiros según el tipo de persona: solo cuando quedan con saldo. */
function deLosRetiros({ foto, capitalId, retiros }: DatosDeHallazgosDelEjercicio): HallazgoDeCierre[] {
  if (!retiros || retiros.saldo === 0) return [];
  const dePatrimonio = retiros.rubro === 'capital' || retiros.rubro === 'aportes_para_futuras_capitalizaciones';
  if (foto.tipoDePersona === 'juridica') {
    if (!dePatrimonio) return [];
    const texto =
      'La cuenta de retiros tiene saldo: en una sociedad debe ser cuenta por cobrar al socio o dividendo con acta.';
    return [hallazgo('retiros_en_sociedad', 'aviso', texto)];
  }
  if (foto.tipoDePersona !== 'individual' || capitalId === null) return [];
  return deLosRetirosDelPropietario(situacionDeRetiros(retiros, capitalId));
}

function deLosRetirosDelPropietario(situacion: ReturnType<typeof situacionDeRetiros>): HallazgoDeCierre[] {
  if (situacion === 'saldo_acreedor') {
    const texto = 'La cuenta de retiros tiene saldo acreedor: no se traslada a Capital.';
    return [hallazgo('retiros_con_saldo_acreedor', 'pide_motivo', texto)];
  }
  if (situacion !== 'no_es_deudora_de_patrimonio') return [];
  const texto = 'La cuenta de retiros no es una cuenta deudora de capital: no se traslada. Revise Enlaces contables.';
  return [hallazgo('retiros_no_se_trasladan', 'aviso', texto)];
}

function registradosDespues({ registradosDespues }: DatosDeHallazgosDelEjercicio): HallazgoDeCierre[] {
  const { cantidad, totalCentavos } = registradosDespues;
  if (cantidad === 0) return [];
  return [
    hallazgo(
      'registrado_en_el_anio_siguiente',
      'aviso',
      `${cantidad} partida(s) de hechos de este año se registraron en el siguiente (${montoEnTexto(totalCentavos)}). ` +
        'Si es importante, registre en el período de cierre el gasto contra «Gastos acumulados por pagar» y, en el año ' +
        'siguiente, la partida contraria. No lo ajuste contra Proveedores.',
    ),
  ];
}

/** Lo que solo se revisa al cerrar el año (cierre anual §4.3). */
export function hallazgosDelEjercicio(datos: DatosDeHallazgosDelEjercicio): HallazgoDeCierre[] {
  return [...delImpuesto(datos), ...delRegimen(datos), ...deLosRetiros(datos), ...registradosDespues(datos)];
}

/**
 * Lo de la revisión del mes que pasa a la del año: una apertura incompleta ya no es solo un aviso (§8.1), y la apertura
 * sin armar no se repite si ya sale como faltante.
 */
export const hallazgosDelMesParaElAnio = (
  hallazgos: readonly HallazgoDeCierre[],
  faltaLaApertura: boolean,
): HallazgoDeCierre[] =>
  hallazgos
    .filter((h) => !faltaLaApertura || h.codigo !== 'apertura_sin_armar')
    .map((h) =>
      h.codigo === 'apertura_sin_resultados' || h.codigo === 'apertura_resultado_en_una_cifra'
        ? { ...h, nivel: 'pide_motivo' }
        : h,
    );
