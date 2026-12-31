import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiPorFacturar, type DatosDeLiga } from '../../servicios/por-facturar.api';
import { apiRecepciones } from '../../servicios/recepciones.api';
import { unaSolaVez } from '../compartido/una-sola-vez';
import {
  alternarCubrible,
  cubribles,
  datosDeLiga,
  disponibles,
  erroresDeLiga,
  type Cubrible,
  type LineaPorLigar,
} from './edicion-de-liga';
import { resumenDeLiga } from './resumen-de-liga';

function usarDatosDeLaLiga(documentoDeCompraId: string) {
  const lineas = ref<LineaPorLigar[]>([]);
  const titulo = ref('');
  const { datos: todos, cargando } = usarCarga<Cubrible[]>(
    async () => {
      const [bandeja, para] = await Promise.all([
        apiRecepciones.listar({}),
        apiPorFacturar.paraLigar(documentoDeCompraId),
      ]);
      const propias = bandeja.lineas.filter((l) => l.documentoId === documentoDeCompraId);
      titulo.value = propias[0] ? `${propias[0].documento} · ${propias[0].proveedorNombre}` : '';
      lineas.value = propias.map((l) => ({
        lineaId: l.lineaId,
        descripcion: [l.conceptoNombre, l.descripcion].filter(Boolean).join(': '),
        costo: l.costo,
        elegidas: [],
        cantidadFacturada: '',
      }));
      return cubribles(para.entradas);
    },
    [],
    'No se pudo cargar lo que se puede ligar.',
  );
  return { lineas, titulo, todos, cargando };
}

interface Contexto {
  documentoDeCompraId: string;
  lineas: () => LineaPorLigar[];
  motivo: () => string;
  clave: string;
  todos: () => Cubrible[];
}

/** Primero el ensayo (el servidor calcula sin guardar), después la confirmación con lo que va a pasar. */
function usarConfirmacionDeLiga(datos: () => DatosDeLiga, todos: () => Cubrible[]) {
  const avisos = usarAvisos();
  const router = useRouter();
  const avisoDeDiferencia = ref('');

  async function ligarDeVerdad(): Promise<void> {
    const hecho = await apiPorFacturar.ligar(datos(), false);
    avisos.exito('Factura ligada: no vuelva a recibirla.');
    hecho.avisos.forEach((aviso) => avisos.info(aviso));
    await router.push({ name: 'inventarios.por-recibir' });
  }

  async function intentar(): Promise<void> {
    const ensayo = await apiPorFacturar.ligar(datos(), true);
    const pregunta = { titulo: 'Ligar la factura', mensaje: resumenDeLiga(ensayo, todos()), textoConfirmar: 'Ligar' };
    if (await avisos.confirmar(pregunta)) await ligarDeVerdad();
  }

  function atender(error: unknown): void {
    if (error instanceof ErrorApi && error.codigo === 'diferencia_pide_motivo') {
      avisoDeDiferencia.value = error.message;
      return;
    }
    avisos.error(error instanceof Error ? error.message : 'No se pudo ligar.');
  }

  return { avisoDeDiferencia, intentar: () => intentar().catch(atender) };
}

function usarEnvioDeLiga({ documentoDeCompraId, lineas, motivo, clave, todos }: Contexto) {
  const enviando = ref(false);
  const errores = ref<Record<string, string>>({});
  const { avisoDeDiferencia, intentar } = usarConfirmacionDeLiga(
    () => datosDeLiga(documentoDeCompraId, lineas(), { clave, motivo: motivo() }),
    todos,
  );

  const enviar = unaSolaVez<void>(async () => {
    errores.value = erroresDeLiga(lineas());
    if (Object.keys(errores.value).length) return;
    enviando.value = true;
    await intentar();
    enviando.value = false;
  });

  return { enviando, errores, avisoDeDiferencia, enviar: () => enviar() };
}

/** «¿De qué entrada es?»: por cada línea de la factura se marca lo que ya había llegado. */
export function usarLiga(documentoDeCompraId: string) {
  const datos = usarDatosDeLaLiga(documentoDeCompraId);
  const motivo = ref('');
  const envio = usarEnvioDeLiga({
    documentoDeCompraId,
    lineas: () => datos.lineas.value,
    motivo: () => motivo.value,
    clave: crypto.randomUUID(),
    todos: () => datos.todos.value,
  });
  const opciones = computed(() =>
    datos.lineas.value.map((linea) => ({
      linea,
      cubribles: disponibles(datos.todos.value, datos.lineas.value, linea),
    })),
  );
  const alternar = (indice: number, movimientoId: string) => {
    const linea = datos.lineas.value[indice]!;
    datos.lineas.value[indice] = alternarCubrible(datos.todos.value, linea, movimientoId);
  };
  return { ...datos, ...envio, motivo, opciones, alternar };
}
