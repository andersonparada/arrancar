import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { avisosDeLoPendiente } from '../avisos-de-embargos.js';
import { embargosQueCorren } from '../descuentos-programados.js';
import type { ResultadoDeEmbargos } from '../embargos.js';
import type { EmbargoFijado } from '../embargos-fijados.js';
import type { AvisoDeRecibo, LineaCalculada } from '../salida.js';

const aviso = (codigo: string, detalle: string | null = null): AvisoDeRecibo => ({ codigo, detalle });

/** Lo que los avisos del finiquito necesitan de los descuentos ya aplicados. */
export interface ResumenDeAvisos {
  /** El contexto sin los embargos fijados a mano, como lo recibió el cálculo. */
  contexto: ContextoDeEmbargos;
  embargos: ResultadoDeEmbargos;
  fijados: readonly EmbargoFijado[];
  /** Las líneas de anticipos, deudas, préstamos y voluntarios ya aplicadas. */
  deudas: readonly LineaCalculada[];
  limiteSobreElTope: boolean;
}

/** Cada embargo que sigue su curso al terminar la relación: se informa al juzgado la terminación, aunque se retenga 0. */
function avisosDeEmbargosActivos({ contexto, fijados }: ResumenDeAvisos): AvisoDeRecibo[] {
  const ids = new Set(
    [...embargosQueCorren(contexto), ...fijados.map(({ descuento }) => descuento)].map(({ id }) => id),
  );
  return [...ids].map((id) => aviso('embargo_activo_en_terminacion', id));
}

/** Con la lectura literal sin salario mínimo conocido no se sabe si el embargo común procede: se avisa. */
function avisoDeMinimoDesconocido({ contexto, embargos }: ResumenDeAvisos): AvisoDeRecibo[] {
  const { configuracion, minimoDiario } = contexto.entrada;
  const hayComunes = embargos.lineas.some((linea) => linea.naturaleza === 'embargo_judicial');
  return configuracion.embargos.base === 'literal' && minimoDiario === null && hayComunes
    ? [aviso('embargo_sin_minimo_conocido')]
    : [];
}

/**
 * Los avisos de los descuentos del finiquito, sin cifras (§23.5): `embargo_sin_margen`, `embargo_excede_limite`,
 * `embargo_fijado_excede_limite` y los de lo fijado a mano, `embargo_activo_en_terminacion` por cada orden que sigue,
 * `saldo_de_deuda_sin_cubrir` por cada deuda que no se cubrió y `limite_de_voluntarios_sobre_el_tope`.
 */
export function avisosDeLosDescuentosDelFiniquito(resumen: ResumenDeAvisos): AvisoDeRecibo[] {
  const sinCubrir = resumen.deudas.filter(
    (linea) => linea.pendienteNoDescontado > 0 && linea.descuentoProgramadoId !== null,
  );
  return [
    ...avisosDeLoPendiente(resumen.embargos.lineas),
    ...resumen.embargos.avisos,
    ...avisosDeEmbargosActivos(resumen),
    ...avisoDeMinimoDesconocido(resumen),
    ...sinCubrir.map((linea) => aviso('saldo_de_deuda_sin_cubrir', linea.descuentoProgramadoId)),
    ...(resumen.limiteSobreElTope ? [aviso('limite_de_voluntarios_sobre_el_tope')] : []),
  ];
}
