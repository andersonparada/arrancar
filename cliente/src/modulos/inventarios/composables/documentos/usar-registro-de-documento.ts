import { REVISE_LOS_CAMPOS } from '../compartido/avisos-del-formulario';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Documento } from '../../servicios/documentos.api';
import { unaSolaVez } from '../compartido/una-sola-vez';

interface Registro {
  /** Lo que falta en el formulario, antes de molestar al servidor. */
  errores: () => Record<string, string>;
  /** Lo que va a pasar, para confirmarlo. */
  resumen: () => string;
  titulo: string;
  enviar: () => Promise<Documento>;
}

type Herramientas = ReturnType<typeof usarHerramientas>;

function usarHerramientas() {
  return { router: useRouter(), avisos: usarAvisos(), formulario: usarFormulario() };
}

async function confirmarYEnviar(
  { router, avisos, formulario }: Herramientas,
  rutaDeLaFicha: string,
  { errores: revisar, resumen, titulo, enviar: mandar }: Registro,
): Promise<void> {
  avisos.cerrarErrores();
  const faltantes = revisar();
  formulario.errores.value = faltantes;
  if (Object.keys(faltantes).length) {
    avisos.error(REVISE_LOS_CAMPOS);
    return;
  }
  if (!(await avisos.confirmar({ titulo, mensaje: resumen(), textoConfirmar: 'Registrar' }))) return;
  let documento: Documento | null = null;
  if (!(await formulario.enviar(async () => (documento = await mandar())))) return;
  const guardado = documento as Documento | null;
  if (!guardado) return;
  avisos.exito(`Documento n.º ${guardado.numero} registrado.`);
  guardado.avisos.forEach((aviso) => avisos.info(aviso));
  await router.push({ name: rutaDeLaFicha, params: { documentoId: guardado.id } });
}

/**
 * Registrar un documento: revisa lo escrito, pide confirmar con el resumen, lo envía y lleva a la ficha. Los avisos
 * del servidor (recomendaciones que no impidieron guardar) se muestran al guardar y quedan en la ficha, que por
 * omisión es la del movimiento (los traslados tienen la suya).
 */
export function usarRegistroDeDocumento(rutaDeLaFicha = 'inventarios.movimientos.ficha') {
  const herramientas = usarHerramientas();
  const { enviando, errores } = herramientas.formulario;
  const registrar = unaSolaVez((registro: Registro) => confirmarYEnviar(herramientas, rutaDeLaFicha, registro));
  return { enviando, errores, registrar };
}
