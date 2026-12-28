import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiReproduccion, type PartoRegistrado, type ServicioRegistrado } from '../../servicios/reproduccion.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { proponerCategoriaDeLaMadre } from './categoria-de-la-madre';
import { enviarServicio, MENSAJE_DE_MISMO_CELO } from './envio-de-servicio';
import { datosDeDiagnostico, diagnosticoCerrado } from './edicion-de-diagnostico';
import { datosDeParto, faltaDeAretes, partoCerrado, resumenDelParto, type EdicionDeParto } from './edicion-de-parto';
import { datosDeSecado, datosDeDestete, desteteCerrado, secadoCerrado } from './edicion-de-secado-y-destete';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { datosDeServicio, servicioCerrado } from './edicion-de-servicio';
import { usarVentanaDeCamada } from './usar-ventana-de-camada';
import { usarVentanaDeDesteteDeCamada } from './usar-ventana-de-destete-de-camada';
import { traerHistoriaDeLaMadre } from './usar-historia-del-parto';
import { usarVentanaDeEvento } from './usar-ventana-de-evento';

type AlCambiar = () => Promise<void> | void;

/** Lo que se dice tras registrar un parto: las crías, los avisos del servidor y la propuesta para la madre. */
async function alRegistrarElParto(respuesta: PartoRegistrado): Promise<void> {
  const avisos = usarAvisos();
  const { parto, crias } = respuesta;
  avisos.exito(`${resumenDelParto(parto.criasVivas, parto.criasMuertas)}${faltaDeAretes(crias)}`);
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

/** `null`: era el mismo celo y no se anotó nada. */
function avisarElServicio(respuesta: ServicioRegistrado | null): void {
  const avisos = usarAvisos();
  if (!respuesta) return avisos.exito(MENSAJE_DE_MISMO_CELO);
  avisos.exito('Servicio registrado.');
  respuesta.avisos?.forEach((aviso) => avisos.error(aviso.mensaje));
}

function usarVentanaDeServicio(alCambiar: AlCambiar) {
  const especies = usarEspeciesHabilitadas();
  return usarVentanaDeEvento({
    cerrada: servicioCerrado,
    preparar: (edicion, clave) => datosDeServicio(edicion, { clave, especies: especies.value }),
    enviar: enviarServicio,
    alGuardar: async (respuesta) => {
      avisarElServicio(respuesta);
      await alCambiar();
    },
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

/** Las ventanas de servicio, palpación, parto, camada, secado y destete; cada una avisa y llama a `alCambiar` al guardar. */
export function usarVentanasDeReproduccion(alCambiar: AlCambiar) {
  const terminar = terminarCon(alCambiar);
  return {
    servicio: usarVentanaDeServicio(alCambiar),
    camada: usarVentanaDeCamada(alCambiar),
    desteteDeCamada: usarVentanaDeDesteteDeCamada(alCambiar),
    diagnostico: usarVentanaDeDiagnostico(terminar),
    parto: usarVentanaDeParto(alCambiar),
    secado: usarVentanaDeSecado(terminar),
    destete: usarVentanaDeDestete(alCambiar),
  };
}
