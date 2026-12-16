import { sumarMeses } from './calculo/finiquito/fechas.js';
import { esFechaIso } from './fecha-iso.js';
import { sumarDias } from './periodos-de-planilla.js';
import { motivoValido } from './motivos-de-planilla.js';
import {
  FinDeLactanciaAnteriorALaLey,
  MotivoDeProteccionRequerido,
  ProteccionDeMaternidadInvalida,
} from './errores-de-proteccion-de-maternidad.js';

/** Las fechas que la empresa anota del embarazo y la lactancia (CT arts. 151 c, 152 y 153): nunca diagnóstico ni texto libre. */
export interface DatosDeProteccion {
  /** Desde esta fecha corre la protección: el día en que la persona avisó a la empresa. */
  fechaDeAviso: string;
  fechaDeCertificacion: string | null;
  fechaProbableDeParto: string | null;
  fechaRealDeParto: string | null;
  /** La propone el sistema a partir del parto, y se puede editar. Exige la fecha real del parto. */
  fechaFinDeLactancia: string | null;
}

/** La autorización judicial para terminar la relación (CT art. 151 c): lo único de texto que se guarda. */
export interface AutorizacionJudicial {
  juzgado: string;
  expediente: string;
  fechaDeAutorizacion: string;
}

export const LARGO_MAXIMO_DE_LA_AUTORIZACION = 120;

/**
 * Las cifras con que se cuenta la lactancia (CT arts. 152 y 153): el descanso posnatal y los meses de lactancia desde que la
 * madre regresa a sus labores. Son ley, con vigencia; la empresa solo puede alargar la propuesta, nunca bajar la ley.
 */
export interface ReglasDeLactancia {
  descansoPostnatalDias: number;
  /** Los meses de la ley: abajo de ellos el fin de la lactancia no se acepta. */
  mesesDeLaLey: number;
  /** Los meses con que se propone: el mayor entre la ley y lo que la empresa alargó. */
  mesesPropuestos: number;
}

/** Entre qué fechas rige la relación laboral de la persona. */
export interface VigenciaDeLaRelacion {
  fechaDeInicio: string;
  fechaDeFin: string | null;
}

function exigirFecha(texto: string | null, nombre: string): void {
  if (texto !== null && !esFechaIso(texto))
    throw new ProteccionDeMaternidadInvalida(`«${nombre}» no es una fecha válida.`);
}

/** Cada fecha es real del calendario. @throws ProteccionDeMaternidadInvalida */
function exigirFechasReales(datos: DatosDeProteccion): void {
  exigirFecha(datos.fechaDeAviso, 'Fecha del aviso');
  exigirFecha(datos.fechaDeCertificacion, 'Fecha de la certificación');
  exigirFecha(datos.fechaProbableDeParto, 'Fecha probable del parto');
  exigirFecha(datos.fechaRealDeParto, 'Fecha real del parto');
  exigirFecha(datos.fechaFinDeLactancia, 'Fecha de fin de la lactancia');
}

/** El orden entre las fechas. @throws ProteccionDeMaternidadInvalida */
function exigirOrden(datos: DatosDeProteccion, hoy: string): void {
  const { fechaDeAviso, fechaDeCertificacion, fechaRealDeParto, fechaFinDeLactancia } = datos;
  if (fechaDeCertificacion !== null && fechaDeCertificacion < fechaDeAviso) {
    throw new ProteccionDeMaternidadInvalida('La certificación no puede ser anterior al aviso.');
  }
  if (fechaRealDeParto !== null && fechaRealDeParto > hoy) {
    throw new ProteccionDeMaternidadInvalida('La fecha real del parto no puede ser futura.');
  }
  if (fechaFinDeLactancia === null) return;
  if (fechaRealDeParto === null || fechaFinDeLactancia <= fechaRealDeParto) {
    throw new ProteccionDeMaternidadInvalida(
      'El fin de la lactancia exige la fecha real del parto y es posterior a ella.',
    );
  }
}

/** El aviso cae dentro de la relación: antes de que empiece o después de que termine no protege a nadie. */
function exigirDentroDeLaRelacion(aviso: string, relacion: VigenciaDeLaRelacion): void {
  const despues = relacion.fechaDeFin !== null && aviso > relacion.fechaDeFin;
  if (aviso < relacion.fechaDeInicio || despues) {
    throw new ProteccionDeMaternidadInvalida('El aviso debe caer dentro de la relación laboral de la persona.');
  }
}

/** @throws ProteccionDeMaternidadInvalida */
export function validarDatosDeProteccion(
  datos: DatosDeProteccion,
  contexto: { hoy: string; relacion: VigenciaDeLaRelacion; lactancia?: ReglasDeLactancia | null },
): void {
  exigirFechasReales(datos);
  exigirOrden(datos, contexto.hoy);
  exigirLactanciaDeLaLey(datos, contexto.lactancia ?? null);
  exigirDentroDeLaRelacion(datos.fechaDeAviso, contexto.relacion);
}

/** @throws ProteccionDeMaternidadInvalida si falta alguno o el largo no sirve. */
export function validarAutorizacion(autorizacion: AutorizacionJudicial): AutorizacionJudicial {
  const juzgado = autorizacion.juzgado.trim();
  const expediente = autorizacion.expediente.trim();
  for (const [nombre, texto] of [
    ['Juzgado', juzgado],
    ['Expediente', expediente],
  ] as const) {
    if (texto.length === 0 || texto.length > LARGO_MAXIMO_DE_LA_AUTORIZACION) {
      throw new ProteccionDeMaternidadInvalida(`«${nombre}» es obligatorio y admite hasta 120 caracteres.`);
    }
  }
  exigirFecha(autorizacion.fechaDeAutorizacion, 'Fecha de la autorización');
  return { juzgado, expediente, fechaDeAutorizacion: autorizacion.fechaDeAutorizacion };
}

/** @throws MotivoDeProteccionRequerido */
export function exigirMotivo(motivo: string | null | undefined): string {
  const limpio = motivoValido(motivo);
  if (limpio === null) throw new MotivoDeProteccionRequerido();
  return limpio;
}

/** El primer día en que la madre regresa a sus labores: el parto real más los días del descanso posnatal (CT art. 152). */
export function regresoALasLabores(fechaRealDeParto: string, reglas: ReglasDeLactancia): string {
  return sumarDias(fechaRealDeParto, reglas.descansoPostnatalDias);
}

/** El fin de la lactancia más temprano que acepta la ley: los meses de la ley desde el regreso a las labores (CT arts. 152 y 153). */
export function cotaLegalDeLactancia(fechaRealDeParto: string, reglas: ReglasDeLactancia): string {
  return sumarMeses(regresoALasLabores(fechaRealDeParto, reglas), reglas.mesesDeLaLey);
}

/**
 * El fin de la lactancia no baja de la ley: se puede alargar (por prescripción médica o pacto) pero no acortar. Para terminar
 * antes se cierra la protección (`fechaFinDeProteccion`), nunca con un cálculo del sistema.
 * @throws ProteccionDeMaternidadInvalida
 */
function exigirLactanciaDeLaLey(datos: DatosDeProteccion, reglas: ReglasDeLactancia | null): void {
  const { fechaRealDeParto, fechaFinDeLactancia } = datos;
  if (reglas === null || fechaRealDeParto === null || fechaFinDeLactancia === null) return;
  if (fechaFinDeLactancia < cotaLegalDeLactancia(fechaRealDeParto, reglas)) {
    throw new FinDeLactanciaAnteriorALaLey();
  }
}

/**
 * La fecha de fin de la lactancia que el sistema propone: los meses propuestos desde que la madre regresa a sus labores,
 * es decir, el parto real más el descanso posnatal (CT arts. 152 y 153). Sin parto real o sin cifras de la ley, no hay propuesta.
 */
export function proponerFinDeLactancia(
  fechaRealDeParto: string | null,
  reglas: ReglasDeLactancia | null,
): string | null {
  if (fechaRealDeParto === null || reglas === null || reglas.mesesPropuestos <= 0) return null;
  return sumarMeses(regresoALasLabores(fechaRealDeParto, reglas), reglas.mesesPropuestos);
}
