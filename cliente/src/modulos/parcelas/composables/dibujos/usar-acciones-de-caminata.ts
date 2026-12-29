import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { deshacer, dibujoDeLaCaminata } from './caminata';
import type { usarCaptura } from './usar-captura';
import type { usarEnvioDeDibujo } from './usar-envio-de-dibujo';
import type { usarCurva } from './usar-curva';
import { envioNuevo, type usarEsquinas } from './usar-esquinas';

export type FaseDeCaminata = 'inicio' | 'caminando' | 'pausa' | 'resumen';

export interface PiezasDeCaminata {
  esquinas: ReturnType<typeof usarEsquinas>;
  fase: Ref<FaseDeCaminata>;
  captura: ReturnType<typeof usarCaptura>;
  envio: ReturnType<typeof usarEnvioDeDibujo>;
  cerrando: Ref<boolean>;
  curva: ReturnType<typeof usarCurva>;
}

const PREGUNTA_DE_DESCARTE = {
  titulo: 'Descartar el dibujo',
  mensaje: 'Se borran las esquinas marcadas en este teléfono. No se pueden recuperar.',
  textoConfirmar: 'Descartar',
  peligroso: true,
};

/** Empezar, seguir, pausar y descartar. */
function usarRecorrido({ esquinas, fase, captura, curva }: PiezasDeCaminata) {
  const avisos = usarAvisos();

  function seguir(): void {
    captura.encender();
    fase.value = 'caminando';
  }

  function pausar(): void {
    captura.apagar();
    curva.perderElHilo();
    fase.value = 'pausa';
  }

  async function descartar(): Promise<void> {
    if (!(await avisos.confirmar(PREGUNTA_DE_DESCARTE))) return;
    captura.apagar();
    esquinas.olvidar();
    fase.value = 'inicio';
  }

  return { seguir, pausar, descartar };
}

/** Marcar, deshacer, nombrar y guardar. */
function usarEdicionDeEsquinas(piezas: PiezasDeCaminata, seguir: () => void) {
  const { esquinas, fase, captura, envio, cerrando, curva } = piezas;
  function marcarEsquina(esElCierre: boolean): void {
    if (curva.cortarSiNoHayLecturas()) return;
    cerrando.value = esElCierre;
    captura.marcado.empezar();
  }

  function deshacerUltima(): void {
    const estabaEnResumen = fase.value === 'resumen';
    esquinas.cambiar(deshacer(esquinas.caminata.value));
    if (estabaEnResumen) seguir();
  }

  async function guardar(): Promise<void> {
    esquinas.envio.value ??= envioNuevo();
    await envio.enviar(dibujoDeLaCaminata(esquinas.caminata.value, esquinas.envio.value));
  }

  function nombrar(indice: number, nombre: string): void {
    const actual = esquinas.caminata.value;
    const lista = actual.esquinas.map((esquina, i) => (i === indice ? { ...esquina, nombre } : esquina));
    esquinas.cambiar({ ...actual, esquinas: lista });
  }

  return { marcarEsquina, deshacerUltima, guardar, nombrar };
}

export function usarAccionesDeCaminata(piezas: PiezasDeCaminata) {
  const recorrido = usarRecorrido(piezas);
  return { ...recorrido, ...usarEdicionDeEsquinas(piezas, recorrido.seguir) };
}
