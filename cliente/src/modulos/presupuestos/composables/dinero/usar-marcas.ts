import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  apiDinero,
  type AccionDeMarca,
  type ListaDeAtrasados,
  type MarcaHecha,
  type PendienteDeDinero,
} from '../../servicios/dinero.api';
import { avisoDeMovido, marcaNueva, solicitudDeMarca, mesActualDe, type EdicionDeMarca } from './marca';
import { sumar } from './respuesta';

const HECHO: Record<AccionDeMarca, string> = {
  ya_se_hizo: 'Marcado como hecho.',
  mover: 'Movido.',
  quitar: 'Quitado.',
};

interface Entorno {
  hoy: () => string;
  recargar: () => Promise<void>;
}

/** «Sí, todavía»: pasarlo a este mes, sin preguntar más (se deshace en «Lo que usted marcó»). */
function usarSiTodavia({ hoy, recargar }: Entorno) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  return async (pendiente: PendienteDeDinero): Promise<void> => {
    if (enviando.value) return;
    const edicion = { ...marcaNueva(pendiente, hoy(), 'mover'), mesNuevo: mesActualDe(hoy()) };
    if (await enviar(() => apiDinero.marcar(solicitudDeMarca(edicion))))
      avisos.exito(avisoDeMovido(pendiente, edicion.mesNuevo));
    await recargar();
  };
}

/** Deshacer una marca y quitar toda una lista de atrasados, con confirmación. */
function usarAccionesEnLote({ recargar }: Entorno) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();

  async function deshacer(marca: MarcaHecha): Promise<void> {
    const mensaje = `${marca.rubro}: ${formatearMonto(marca.monto)} de ${formatearMes(marca.mesOrigen)} volverá a esperarse.`;
    if (!(await avisos.confirmar({ titulo: 'Deshacer', mensaje, textoConfirmar: 'Deshacer' }))) return;
    if (await enviar(() => apiDinero.deshacer(marca.id))) avisos.exito('Deshecho.');
    await recargar();
  }

  async function quitarTodos(lista: ListaDeAtrasados, montos: string[]): Promise<void> {
    const mensaje = `Se quitan ${montos.length} por ${formatearMonto(sumar(montos))}. No cambia el presupuesto y puede deshacer cada uno.`;
    const opciones = { titulo: 'Quitar todos', mensaje, textoConfirmar: 'Quitar todos', peligroso: true };
    if (!(await avisos.confirmar(opciones))) return;
    if (await enviar(() => apiDinero.quitarAtrasados(lista))) avisos.exito('Quitados.');
    await recargar();
  }

  return { deshacer, quitarTodos, trabajando: enviando };
}

/** La ventana de «¿Qué pasó con esto?». */
function usarVentana(entorno: Entorno) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeMarca>(marcaNueva());
  const cerrar = () => (edicion.value = marcaNueva());

  function abrir(pendiente: PendienteDeDinero, accion: AccionDeMarca = 'ya_se_hizo'): void {
    errores.value = {};
    edicion.value = marcaNueva(pendiente, entorno.hoy(), accion);
  }

  async function guardar(): Promise<void> {
    const solicitud = solicitudDeMarca(edicion.value);
    // Si falló pudo haber entrado y perderse la respuesta: se relee para que se vea.
    if (await enviar(() => apiDinero.marcar(solicitud))) {
      avisos.exito(HECHO[solicitud.accion]);
      cerrar();
    }
    await entorno.recargar();
  }

  return { edicion, enviando, errores, abrir, cerrar, guardar };
}

export function usarMarcas(entorno: Entorno) {
  return { ...usarVentana(entorno), siTodavia: usarSiTodavia(entorno), ...usarAccionesEnLote(entorno) };
}
