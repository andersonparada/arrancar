import { computed, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAccesosACajas as api } from '../../servicios/accesos-a-cajas.api';
import {
  alternarCaja,
  marcarTodas,
  nombreDeUsuario,
  opcionesDeUsuarios,
  porNombre,
  resumenDeCambios,
} from './edicion-de-accesos';
import { usarDatosDeAccesos } from './usar-datos-de-accesos';

/** La ventana de accesos: elegir un usuario, marcar sus cajas y guardar el conjunto final. */
export function usarAccesosACajas() {
  const datos = usarDatosDeAccesos();
  const { abierta, cajas, seleccion } = datos;
  const { usuario, resumen, esPropio, opciones, ordenadas } = derivados(datos);
  const guardado = usarGuardado(datos, { usuario, resumen, esPropio });

  return {
    ...datos,
    enviando: guardado.enviando,
    usuario,
    esPropio,
    resumen,
    opciones,
    cajas: ordenadas,
    cerrar: () => (abierta.value = false),
    ...accionesDeSeleccion(seleccion, cajas),
    guardar: guardado.guardar,
  };
}

/** Quien se da acceso a sí mismo lo confirma antes de guardar. */
function confirmarAsignacionPropia(avisos: ReturnType<typeof usarAvisos>, resumen: string | null): Promise<boolean> {
  return avisos.confirmar({
    titulo: 'Cambiar sus propios accesos',
    mensaje: `Está cambiando sus propios accesos. ${resumen ?? ''} Todo queda registrado en la auditoría. ¿Continuar?`,
    textoConfirmar: 'Guardar',
  });
}

/** Marcar una caja o todas. */
function accionesDeSeleccion(seleccion: Ref<string[]>, cajas: Ref<{ id: string }[]>) {
  return {
    alternar: (id: string) => (seleccion.value = alternarCaja(seleccion.value, id)),
    marcar: (marcar: boolean) =>
      (seleccion.value = marcarTodas(
        seleccion.value,
        cajas.value.map((l) => l.id),
        marcar,
      )),
  };
}

/** Lo que se calcula a partir de lo traído: usuario elegido, resumen de cambios y opciones. */
function derivados(datos: ReturnType<typeof usarDatosDeAccesos>) {
  const propioId = usarSesion().usuario?.id ?? null;
  const { usuarios, cajas, usuarioId, original, seleccion } = datos;
  return {
    usuario: computed(() => usuarios.value.find((u) => u.usuarioId === usuarioId.value) ?? null),
    resumen: computed(() => resumenDeCambios(original.value, seleccion.value)),
    esPropio: computed(() => !!usuarioId.value && usuarioId.value === propioId),
    opciones: computed(() => opcionesDeUsuarios(usuarios.value, propioId)),
    ordenadas: computed(() => porNombre(cajas.value)),
  };
}

type Derivados = Pick<ReturnType<typeof derivados>, 'usuario' | 'resumen' | 'esPropio'>;

/** Tras guardar, dice qué bodega le falta al usuario para vender; si no se puede leer, no se avisa. */
async function avisarBodegasQueFaltan(avisos: ReturnType<typeof usarAvisos>, usuarioId: string): Promise<void> {
  const faltan = await api.avisosDeUsuario(usuarioId).catch(() => []);
  if (faltan.length > 0) avisos.info(faltan.map((aviso) => aviso.mensaje).join(' '));
}

/** Guarda el conjunto final; quien se asigna a sí mismo lo confirma primero. */
function usarGuardado(datos: ReturnType<typeof usarDatosDeAccesos>, { usuario, resumen, esPropio }: Derivados) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    const id = datos.usuarioId.value;
    if (!id) return;
    if (esPropio.value && !(await confirmarAsignacionPropia(avisos, resumen.value))) return;
    if (!(await enviar(() => api.reemplazarDeUsuario(id, datos.seleccion.value)))) return;
    avisos.exito(`Accesos de ${usuario.value ? nombreDeUsuario(usuario.value) : 'el usuario'} guardados.`);
    datos.abierta.value = false;
    await avisarBodegasQueFaltan(avisos, id);
  }

  return { enviando, guardar };
}
