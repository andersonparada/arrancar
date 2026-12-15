import { ref, type Ref } from 'vue';
import { useRouter, type Router } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import { numeroDePlanilla } from './edicion-de-planilla';
import { avisosDelCalculo } from './avisos-del-calculo';

type Avisos = ReturnType<typeof usarAvisos>;

/** Lo que cada acción necesita: la planilla de la pantalla, cómo refrescarla y cómo correr sin repetirse. */
interface Contexto {
  planilla: Ref<Planilla | null>;
  recargar: () => Promise<void>;
  avisos: Avisos;
  correr: (accion: () => Promise<void>) => Promise<void>;
}

/** Pregunta antes de hacer algo que no se deshace o que borra trabajo; devuelve si la persona aceptó. */
const preguntar = (avisos: Avisos, mensaje: string, texto: { titulo: string; boton: string; peligroso?: boolean }) =>
  avisos.confirmar({ titulo: texto.titulo, mensaje, textoConfirmar: texto.boton, peligroso: texto.peligroso ?? false });

const MENSAJE_DE_RECALCULAR =
  'Se vuelve a calcular toda la planilla con lo que hay hoy. Los ajustes hechos a mano a las líneas se pierden.';

async function calcular({ planilla, recargar, avisos, correr }: Contexto): Promise<void> {
  const actual = planilla.value;
  if (!actual) return;
  if (actual.estado === 'calculada') {
    const acepto = await preguntar(avisos, MENSAJE_DE_RECALCULAR, {
      titulo: 'Volver a calcular',
      boton: 'Volver a calcular',
    });
    if (!acepto) return;
  }
  await correr(async () => {
    const resultado = await apiPlanillas.calcular(actual.id);
    avisos.exito('Planilla calculada.');
    for (const aviso of avisosDelCalculo(resultado)) avisos.info(aviso);
    await recargar();
  });
}

async function volverABorrador({ planilla, recargar, avisos, correr }: Contexto): Promise<void> {
  const actual = planilla.value;
  const mensaje = 'Los recibos calculados se borran y podrá agregar novedades. Después hay que calcular otra vez.';
  if (!actual || !(await preguntar(avisos, mensaje, { titulo: 'Volver a borrador', boton: 'Volver a borrador' })))
    return;
  await correr(async () => {
    await apiPlanillas.volverABorrador(actual.id);
    avisos.exito('La planilla volvió a borrador.');
    await recargar();
  });
}

async function descartar({ planilla, avisos, correr }: Contexto, router: Router): Promise<void> {
  const actual = planilla.value;
  if (!actual) return;
  const mensaje = `Se elimina la planilla ${numeroDePlanilla(actual)} con sus recibos. Las novedades quedan libres para otra planilla. No se puede deshacer.`;
  if (!(await preguntar(avisos, mensaje, { titulo: 'Descartar planilla', boton: 'Descartar', peligroso: true })))
    return;
  await correr(async () => {
    await apiPlanillas.descartar(actual.id);
    avisos.exito('Planilla descartada.');
    await router.push({ name: 'planilla.planillas' });
  });
}

const MENSAJE_DE_COMPLEMENTARIA =
  'Se crea una planilla del mismo período solo con lo pendiente: las novedades que la planilla aprobada no tomó. Después la calcula y la aprueba como cualquier otra.';

async function crearComplementaria({ planilla, avisos, correr }: Contexto, router: Router): Promise<void> {
  const actual = planilla.value;
  const texto = { titulo: 'Crear planilla complementaria', boton: 'Crear complementaria' };
  if (!actual || !(await preguntar(avisos, MENSAJE_DE_COMPLEMENTARIA, texto))) return;
  await correr(async () => {
    const nueva = await apiPlanillas.complementaria(actual.id, null);
    avisos.exito('Complementaria creada.');
    await router.push({ name: 'planilla.planillas.ficha', params: { planillaId: nueva.id } });
  });
}

/**
 * Las acciones de una planilla que no piden ventana: calcular, volver a borrador, descartar y crear la complementaria.
 * Cada una confirma lo que va a pasar y, al terminar, trae otra vez la ficha.
 */
export function usarAccionesDePlanilla(planilla: Ref<Planilla | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const router = useRouter();
  const trabajando = ref(false);

  /** Corre una acción sin dejar que se repita mientras trabaja; los errores salen como aviso con el mensaje del servidor. */
  async function correr(accion: () => Promise<void>): Promise<void> {
    trabajando.value = true;
    try {
      await accion();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo hacer la acción.');
    } finally {
      trabajando.value = false;
    }
  }

  const contexto: Contexto = { planilla, recargar, avisos, correr };
  return {
    trabajando,
    calcular: () => calcular(contexto),
    volverABorrador: () => volverABorrador(contexto),
    descartar: () => descartar(contexto, router),
    crearComplementaria: () => crearComplementaria(contexto, router),
  };
}
