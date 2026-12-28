import { textoParaTerminarLaManga } from '../pesos/captura-de-manga';
import type { ActividadDeJornada } from '../../servicios/jornadas.api';
import type { DatosDeCambioDeIdentificacion } from '../../servicios/animales.api';
import type { MetodoDePesaje } from '../../servicios/pesajes.api';
import type {
  DatosDeDiagnostico,
  DatosDeServicio,
  MetodoDeDiagnostico,
  ResultadoDeDiagnostico,
  TipoDeServicio,
} from '../../servicios/reproduccion.api';
import type { UnidadDePeso } from '../animales/conversion-de-peso';
import { areteNuevo, datosDeArete } from './edicion-de-arete';
import { datosDeDiagnostico, diagnosticoNuevo } from './edicion-de-diagnostico';
import { datosDeDestete, desteteNuevo, type DatosDeDesteteDelAnimal } from './edicion-de-secado-y-destete';
import { datosDeServicio, servicioNuevo, type HembraElegida } from './edicion-de-servicio';
import { conErrores, type ResultadoDeEdicion } from './resultado-de-edicion';
import { textoDeCantidad, type ActividadDeManga } from './actividades-de-manga';
import { admiteTipoDeServicio, NOMBRES_DE_RESULTADO, NOMBRES_DE_TIPO_DE_SERVICIO } from './textos-de-reproduccion';

/** Lo que el operador llena para cada animal de la manga; solo cuenta lo de la actividad elegida. */
export interface EdicionDeActividad {
  tipoDeServicio: TipoDeServicio;
  toroId: string | null;
  toroExterno: string;
  resultado: ResultadoDeDiagnostico | null;
  metodoDeDiagnostico: MetodoDeDiagnostico;
  diasDeGestacion: string;
  /** En la unidad de la empresa. */
  peso: string;
  metodoDePeso: MetodoDePesaje;
  arete: string;
}

export const edicionDeActividadNueva = (): EdicionDeActividad => ({
  tipoDeServicio: 'monta_natural',
  toroId: null,
  toroExterno: '',
  resultado: null,
  metodoDeDiagnostico: 'palpacion',
  diasDeGestacion: '',
  peso: '',
  metodoDePeso: 'bascula',
  arete: '',
});

/** Lo que se envía por cada animal, según la actividad. */
export type EnvioDeActividad =
  | { actividad: 'servicios'; datos: DatosDeServicio }
  | { actividad: 'palpacion'; datos: DatosDeDiagnostico }
  | { actividad: 'destete'; datos: DatosDeDesteteDelAnimal }
  | { actividad: 'aretear'; datos: { animalId: string; cambio: DatosDeCambioDeIdentificacion } };

/** Lo que se sabe de la manga y del animal elegido al armar el envío. */
export interface ContextoDeActividad {
  animal: HembraElegida;
  fecha: string;
  jornadaId: string;
  responsable: string;
  clave: string;
  unidad: UnidadDePeso;
  hoy?: string;
}

function envioDeServicio(e: EdicionDeActividad, c: ContextoDeActividad): ResultadoDeEdicion<EnvioDeActividad> {
  const edicion = {
    ...servicioNuevo(c.animal, c.responsable, c.fecha),
    // La elección se conserva de un animal a otro: la que no vale para este vuelve a monta natural.
    tipo: admiteTipoDeServicio(e.tipoDeServicio, c.animal.especie) ? e.tipoDeServicio : 'monta_natural',
    toroId: e.toroId,
    toroExterno: e.toroExterno,
  };
  const revisado = datosDeServicio(edicion, { clave: c.clave, jornadaId: c.jornadaId, hoy: c.hoy });
  return 'errores' in revisado ? revisado : { datos: { actividad: 'servicios', datos: revisado.datos } };
}

function envioDeDiagnostico(e: EdicionDeActividad, c: ContextoDeActividad): ResultadoDeEdicion<EnvioDeActividad> {
  const edicion = {
    ...diagnosticoNuevo(c.animal, c.fecha),
    metodo: e.metodoDeDiagnostico,
    resultado: e.resultado,
    diasDeGestacion: e.diasDeGestacion,
  };
  const revisado = datosDeDiagnostico(edicion, { clave: c.clave, jornadaId: c.jornadaId, hoy: c.hoy });
  return 'errores' in revisado ? revisado : { datos: { actividad: 'palpacion', datos: revisado.datos } };
}

function envioDeDestete(e: EdicionDeActividad, c: ContextoDeActividad): ResultadoDeEdicion<EnvioDeActividad> {
  const edicion = { ...desteteNuevo(c.animal, c.fecha), peso: e.peso, metodo: e.metodoDePeso };
  const revisado = datosDeDestete(edicion, c.unidad, c.hoy);
  return 'errores' in revisado ? revisado : { datos: { actividad: 'destete', datos: revisado.datos } };
}

function envioDeArete(e: EdicionDeActividad, c: ContextoDeActividad): ResultadoDeEdicion<EnvioDeActividad> {
  const revisado = datosDeArete({ ...areteNuevo(c.animal), arete: e.arete }, c.fecha);
  return 'errores' in revisado ? revisado : { datos: { actividad: 'aretear', datos: revisado.datos } };
}

/** Arma lo que se envía para el animal elegido, o dice qué falta (en `errores`). */
export function envioDeLaActividad(
  actividad: ActividadDeManga,
  edicion: EdicionDeActividad,
  contexto: ContextoDeActividad,
): ResultadoDeEdicion<EnvioDeActividad> {
  if (actividad === 'servicios') return envioDeServicio(edicion, contexto);
  if (actividad === 'palpacion') return envioDeDiagnostico(edicion, contexto);
  if (actividad === 'destete') return envioDeDestete(edicion, contexto);
  if (actividad === 'aretear') return envioDeArete(edicion, contexto);
  return conErrores({ actividad: 'Esta actividad no se captura aquí.' });
}

/** El primer error, dicho como instrucción para el botón «Siguiente»; vacío si ya se puede guardar. */
export function queFaltaParaLaActividad(
  actividad: ActividadDeManga,
  animal: ContextoDeActividad['animal'] | null,
  entrada: { detalle: Omit<ContextoDeActividad, 'animal' | 'clave'>; edicion: EdicionDeActividad },
): string {
  if (!animal) {
    return actividad === 'aretear' || actividad === 'destete'
      ? 'Toque la cría de la lista.'
      : 'Escriba el arete y elija la hembra.';
  }
  const revisado = envioDeLaActividad(actividad, entrada.edicion, { ...entrada.detalle, animal, clave: 'revision' });
  return 'errores' in revisado ? (Object.values(revisado.errores)[0] ?? '') : '';
}

/** Lo que se lee de lo que quedó registrado para ese animal en la lista de la manga. */
export function resumenDelEnvio(envio: EnvioDeActividad, mostrarPeso: (kilos: number) => string): string {
  switch (envio.actividad) {
    case 'servicios':
      return NOMBRES_DE_TIPO_DE_SERVICIO[envio.datos.tipo];
    case 'palpacion':
      return `${NOMBRES_DE_RESULTADO[envio.datos.resultado]}${
        envio.datos.diasDeGestacion === null ? '' : ` · ${envio.datos.diasDeGestacion} días`
      }`;
    case 'destete':
      return envio.datos.pesoKg ? `Destetada · ${mostrarPeso(Number(envio.datos.pesoKg))}` : 'Destetada';
    case 'aretear':
      return `Arete ${envio.datos.cambio.nuevo ?? ''}`;
  }
}

/** Lo que se le dice al operador antes de terminar la manga: cuántos registros hizo y, con lote, cuántos faltan. */
export function textoParaTerminarLaSerie(registros: string, faltan: number | null): string {
  const pendientes = faltan ? ` y faltan ${faltan} del lote.` : '.';
  return `Se registraron ${registros}${pendientes}`;
}

/** Lo que queda de la manga al terminar: «5 animales pesados, promedio 900 lb.» o «3 servicios.» */
export function textoFinalDeLaManga(actividad: ActividadDeJornada, cantidad: number, promedio: string | null): string {
  const cuantos = textoDeCantidad(actividad, cantidad);
  return promedio && cantidad ? `${cuantos}, promedio ${promedio}.` : `${cuantos}.`;
}

/** Lo que se sabe de la manga para decir qué se hizo: la actividad, cuántos registros, el pesaje y cuántos faltan. */
export interface EntradaDeTextosDeLaManga {
  actividad: ActividadDeJornada;
  cantidad: number;
  pesaje: { cabezas: number; promedioKg: number | null };
  faltan: number | null;
}

/** Los dos textos de la manga: el de la confirmación al terminar y el del resumen final. */
export function textosDeLaManga(
  entrada: EntradaDeTextosDeLaManga,
  mostrar: (kilos: number) => string,
): { cierre: string; final: string } {
  const { actividad, cantidad, pesaje, faltan } = entrada;
  if (actividad === 'pesaje') {
    const promedio = pesaje.promedioKg === null ? null : mostrar(pesaje.promedioKg);
    return {
      cierre: textoParaTerminarLaManga(pesaje, faltan, mostrar),
      final: textoFinalDeLaManga(actividad, cantidad, promedio),
    };
  }
  return {
    cierre: textoParaTerminarLaSerie(textoDeCantidad(actividad, cantidad), faltan),
    final: textoFinalDeLaManga(actividad, cantidad, null),
  };
}
