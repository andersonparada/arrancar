import { ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiParcelas, type FichaDeParcela } from '../../servicios/parcelas.api';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import { cerrar, marcar } from './caminata';
import type { EsquinaLeida } from './captura';
import { usarAccionesDeCaminata, type FaseDeCaminata, type PiezasDeCaminata } from './usar-acciones-de-caminata';
import { usarCaptura } from './usar-captura';
import { usarCurva } from './usar-curva';
import { usarEnvioDeDibujo } from './usar-envio-de-dibujo';
import { usarEsquinas } from './usar-esquinas';

/** Al guardar se olvida el pendiente y se vuelve a la ficha, en la pestaña del dibujo. */
function usarEnvioDeLaCaminata(parcelaId: string, { caminata, olvidar }: ReturnType<typeof usarEsquinas>) {
  const router = useRouter();
  const avisos = usarAvisos();
  return usarEnvioDeDibujo(parcelaId, caminata, {
    alGuardar: () => {
      olvidar();
      avisos.exito('Dibujo guardado. La superficie de la parcela no cambió.');
      void router.push({ name: 'parcelas.parcelas.ficha', params: { parcelaId }, query: { pestana: 'dibujo' } });
    },
    alGuardarAnterior: () =>
      avisos.info(
        'Se alcanzó a guardar la versión anterior del dibujo. Guarde esta y revise en la ficha cuál queda en el plano.',
      ),
  });
}

/** Una esquina leída se agrega, o cierra la figura y apaga la ubicación. */
function anotarEsquina(piezas: Omit<PiezasDeCaminata, 'captura' | 'envio' | 'curva'>, leida: EsquinaLeida): boolean {
  const { esquinas, fase, cerrando } = piezas;
  const actual = esquinas.caminata.value;
  esquinas.cambiar(cerrando.value ? cerrar(actual, leida) : marcar(actual, leida));
  if (!esquinas.caminata.value.cerrada) return false;
  fase.value = 'resumen';
  return true;
}

function faseInicial({ cerrada, esquinas }: { cerrada: boolean; esquinas: unknown[] }): FaseDeCaminata {
  if (cerrada) return 'resumen';
  return esquinas.length > 0 ? 'pausa' : 'inicio';
}

/** La ficha se carga antes de empezar; la caminata sigue aunque después se pierda la señal. */
function usarPiezasDeCaminata(parcelaId: string, codigo: () => string): PiezasDeCaminata {
  const esquinas = usarEsquinas(parcelaId, codigo);
  const fase: Ref<FaseDeCaminata> = ref(faseInicial(esquinas.caminata.value));
  const cerrando = ref(false);
  const curva = usarCurva(esquinas);
  const captura = usarCaptura((leida) => {
    if (anotarEsquina({ esquinas, fase, cerrando }, leida)) captura.apagar();
  }, curva.leer);
  const envio = usarEnvioDeLaCaminata(parcelaId, esquinas);
  return { esquinas, fase, cerrando, curva, captura, envio };
}

/** La pantalla «Caminar»: de «Empezar» al dibujo guardado. */
export function usarCaminata(parcelaId: string) {
  const parcela = usarCarga(
    () => apiParcelas.obtener(parcelaId),
    null as FichaDeParcela | null,
    'No se pudo cargar la parcela. Busque señal antes de empezar.',
  );
  const piezas = usarPiezasDeCaminata(parcelaId, () => parcela.datos.value?.codigo ?? '');
  usarAvisoAlSalir(() => piezas.esquinas.caminata.value.esquinas.length > 0);

  return {
    parcela: parcela.datos,
    cargando: parcela.cargando,
    ...piezas.esquinas,
    ...piezas.captura,
    ...usarAccionesDeCaminata(piezas),
    ...usarAjustesDeSuperficie(),
    fase: piezas.fase,
    curva: piezas.curva,
    enviando: piezas.envio.enviando,
    problemaDeEnvio: piezas.envio.problema,
  };
}
