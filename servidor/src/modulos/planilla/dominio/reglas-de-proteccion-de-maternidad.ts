import { sumarMeses } from './calculo/finiquito/fechas.js';
import { esFechaIso } from './fecha-iso.js';
import { motivoValido } from './motivos-de-planilla.js';
import { MotivoDeProteccionRequerido, ProteccionDeMaternidadInvalida } from './errores-de-proteccion-de-maternidad.js';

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
  contexto: { hoy: string; relacion: VigenciaDeLaRelacion },
): void {
  exigirFechasReales(datos);
  exigirOrden(datos, contexto.hoy);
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

/**
 * La fecha de fin de la lactancia que el sistema propone: `meses` meses después del parto real (CT art. 153). La empresa
 * puede alargarla pero no acortar la cifra de la ley; la persona que registra la puede cambiar. Sin parto real, no hay propuesta.
 */
export function proponerFinDeLactancia(fechaRealDeParto: string | null, meses: number | null): string | null {
  if (fechaRealDeParto === null || meses === null || meses <= 0) return null;
  return sumarMeses(fechaRealDeParto, meses);
}
