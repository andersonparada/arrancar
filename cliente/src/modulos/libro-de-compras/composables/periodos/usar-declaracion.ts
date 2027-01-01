import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiPeriodos,
  type FormularioDeDeclaracion,
  type ResultadoDeCambioDePeriodo,
} from '../../servicios/periodos.api';
import { apiSat2237 } from '../../servicios/sat-2237.api';
import { VENTANA_DE_DECLARACION as textos } from '../../textos-de-periodos';
import { cuerpoDeDeclaracion, declaracionVacia } from './datos-de-periodos';

function avisarResultado(esRectificacion: boolean, resultado?: ResultadoDeCambioDePeriodo): void {
  const avisos = usarAvisos();
  avisos.exito(esRectificacion ? textos.exitoRectificacion : textos.exito);
  resultado?.avisos.forEach((aviso) => avisos.info(aviso));
}

/** Lo que falta saber del saldo del mes anterior, para preguntarlo junto a sus campos; sin verlo, no se dice nada. */
function usarAvisoDeSaldos(mes: () => string) {
  const avisoDeSaldos = ref<string | null>(null);

  async function traer(): Promise<void> {
    avisoDeSaldos.value = null;
    try {
      avisoDeSaldos.value = (await apiSat2237.obtener(mes())).avisoDeSaldos;
    } catch {
      // Quien no ve el libro declara igual: el aviso vuelve en la respuesta de la declaración.
    }
  }

  return { avisoDeSaldos, traer };
}

/**
 * La ventana de declarar un período: lo que se escribe, el envío y los errores por campo. `mes` es `AAAA-MM`;
 * `alTerminar` vuelve a pedir el período. Los avisos del servidor se muestran uno por uno.
 */
export function usarDeclaracion(
  mes: () => string,
  alTerminar: () => Promise<void>,
  formularioVigente: () => FormularioDeDeclaracion | null = () => null,
) {
  const { enviando, errores, enviar } = usarFormulario();
  const [abierta, edicion, aviso] = [ref(false), ref(declaracionVacia()), usarAvisoDeSaldos(mes)];

  function abrir(): void {
    edicion.value = declaracionVacia();
    errores.value = {};
    abierta.value = true;
    void aviso.traer();
  }

  async function guardar(esRectificacion: boolean): Promise<void> {
    let resultado: ResultadoDeCambioDePeriodo | undefined;
    const cuerpo = cuerpoDeDeclaracion(edicion.value, formularioVigente());
    const bien = await enviar(async () => void (resultado = await apiPeriodos.declarar(mes(), cuerpo)));
    if (!bien) return;
    abierta.value = false;
    avisarResultado(esRectificacion, resultado);
    await alTerminar();
  }

  return { abierta, edicion, enviando, errores, avisoDeSaldos: aviso.avisoDeSaldos, abrir, guardar };
}
