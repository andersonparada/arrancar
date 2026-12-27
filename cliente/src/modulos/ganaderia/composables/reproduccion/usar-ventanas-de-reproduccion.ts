import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiAnimales } from '../../servicios/animales.api';
import { apiReproduccion, type PartoRegistrado } from '../../servicios/reproduccion.api';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { datosDeDiagnostico, diagnosticoCerrado } from './edicion-de-diagnostico';
import { datosDeParto, partoCerrado, resumenDelParto, type EdicionDeParto } from './edicion-de-parto';
import { datosDeSecado, datosDeDestete, desteteCerrado, secadoCerrado } from './edicion-de-secado-y-destete';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { datosDeServicio, servicioCerrado } from './edicion-de-servicio';
import { traerHistoriaDeLaMadre } from './usar-historia-del-parto';
import { usarVentanaDeEvento } from './usar-ventana-de-evento';

type AlCambiar = () => Promise<void> | void;

/**
 * Tras el primer parto el servidor propone otra categoría para la madre (por ejemplo, «vaca»): se le pregunta al
 * operador, nunca se cambia en silencio. Sin permiso para editar animales solo se le avisa.
 */
async function proponerCategoriaDeLaMadre(madreId: string, fecha: string, categoria: string): Promise<void> {
  const avisos = usarAvisos();
  const nombre = nombreDeCategoria(categoria);
  if (!usarSesion().puede('ganaderia.animales.editar')) {
    avisos.exito(`Falta pasar a la madre a «${nombre}»; pídalo a quien pueda editar animales.`);
    return;
  }
  const confirmado = await avisos.confirmar({
    titulo: `Pasar a la madre a «${nombre}»`,
    mensaje: `Es su primer parto. ¿Cambiar su categoría a «${nombre}» desde el ${fecha}? Queda en su historia.`,
    textoConfirmar: `Pasar a ${nombre}`,
  });
  if (!confirmado) return;
  try {
    const ficha = await apiAnimales.obtener(madreId);
    const cambio = { categoria, proposito: ficha.proposito, fecha, motivo: 'primer_parto' as const };
    await apiAnimales.reclasificar(madreId, cambio);
    avisos.exito(`La madre pasó a «${nombre}».`);
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo cambiar la categoría de la madre.');
  }
}

/** Lo que se dice tras registrar un parto: las crías, los avisos del servidor y la propuesta para la madre. */
async function alRegistrarElParto(respuesta: PartoRegistrado): Promise<void> {
  const avisos = usarAvisos();
  const { parto, crias } = respuesta;
  const sinArete = crias.filter((cria) => !cria.arete).length;
  const falta = sinArete
    ? ` ${sinArete === 1 ? 'Falta ponerle arete a 1 cría' : `Faltan aretes a ${sinArete} crías`}.`
    : '';
  avisos.exito(`${resumenDelParto(parto.criasVivas, parto.criasMuertas)}${falta}`);
  respuesta.avisos.forEach((aviso) => avisos.error(aviso.mensaje));
  if (respuesta.categoriaPropuestaDeLaMadre) {
    await proponerCategoriaDeLaMadre(parto.madreId, parto.fecha, respuesta.categoriaPropuestaDeLaMadre);
  }
}

type Terminar = (mensaje: string) => () => Promise<void>;

/** Avisa con `mensaje` y avisa a la pantalla que algo cambió. */
function terminarCon(alCambiar: AlCambiar): Terminar {
  const avisos = usarAvisos();
  return (mensaje) => async () => {
    avisos.exito(mensaje);
    await alCambiar();
  };
}

function usarVentanaDeServicio(terminar: Terminar) {
  const especies = usarEspeciesHabilitadas();
  return usarVentanaDeEvento({
    cerrada: servicioCerrado,
    preparar: (edicion, clave) => datosDeServicio(edicion, { clave, especies: especies.value }),
    enviar: (datos) => apiReproduccion.registrarServicio(datos),
    alGuardar: terminar('Servicio registrado.'),
  });
}

const usarVentanaDeDiagnostico = (terminar: Terminar) =>
  usarVentanaDeEvento({
    cerrada: diagnosticoCerrado,
    preparar: (edicion, clave) => datosDeDiagnostico(edicion, { clave }),
    enviar: (datos) => apiReproduccion.registrarDiagnostico(datos),
    alGuardar: terminar('Diagnóstico registrado.'),
  });

function usarVentanaDeParto(alCambiar: AlCambiar) {
  const unidad = usarUnidadDePeso();
  const ventana = usarVentanaDeEvento({
    cerrada: partoCerrado,
    preparar: (edicion, clave) => datosDeParto(edicion, { clave, unidad: unidad.unidad.value }),
    enviar: (datos) => apiReproduccion.registrarParto(datos),
    alGuardar: async (respuesta) => {
      await alRegistrarElParto(respuesta);
      await alCambiar();
    },
  });
  const abrir = async (inicial: EdicionDeParto): Promise<void> => {
    ventana.abrir(inicial);
    await traerHistoriaDeLaMadre(ventana.edicion);
  };
  return { ...ventana, abrir };
}

const usarVentanaDeSecado = (terminar: Terminar) =>
  usarVentanaDeEvento({
    cerrada: secadoCerrado,
    preparar: (edicion) => datosDeSecado(edicion),
    enviar: (datos) => apiReproduccion.secar(datos.hembraId, datos.fecha),
    alGuardar: terminar('Hembra secada: la lactancia quedó cerrada.'),
  });

/** Destetar a una cría; el secado y el destete no llevan clave de captura (repetirlos, el servidor lo rechaza con su mensaje). */
export function usarVentanaDeDestete(alCambiar: AlCambiar) {
  const unidad = usarUnidadDePeso();
  return usarVentanaDeEvento({
    cerrada: desteteCerrado,
    preparar: (edicion) => datosDeDestete(edicion, unidad.unidad.value),
    enviar: ({ animalId, ...datos }) => apiReproduccion.destetar(animalId, datos),
    alGuardar: terminarCon(alCambiar)('Cría destetada: pasó a la categoría de destete.'),
  });
}

/** Las ventanas de servicio, palpación, parto, secado y destete; cada una avisa y llama a `alCambiar` al guardar. */
export function usarVentanasDeReproduccion(alCambiar: AlCambiar) {
  const terminar = terminarCon(alCambiar);
  return {
    servicio: usarVentanaDeServicio(terminar),
    diagnostico: usarVentanaDeDiagnostico(terminar),
    parto: usarVentanaDeParto(alCambiar),
    secado: usarVentanaDeSecado(terminar),
    destete: usarVentanaDeDestete(alCambiar),
  };
}
