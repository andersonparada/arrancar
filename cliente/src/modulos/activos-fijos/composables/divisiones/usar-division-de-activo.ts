import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { ActivoFicha } from '../../servicios/activos.api';
import { apiDivisiones } from '../../servicios/divisiones.api';
import { fechaDeHoyEn } from '../activos/fecha-de-hoy';
import {
  datosDeDivision,
  datosDeSeparacion,
  edicionDeDivisionNueva,
  edicionDeSeparacionNueva,
  erroresDeDivision,
  erroresDeSeparacion,
  mensajeDeDivision,
  mensajeDeSeparacion,
  type EdicionDeDivision,
  type EdicionDeSeparacion,
} from './edicion-de-division';

const descripcionDe = (activo: ActivoFicha): string => `${activo.codigo} · ${activo.descripcion}`;

/**
 * Lo común de las ventanas de dividir y de separar: lo escrito, si está abierta y cómo se abre (con la fecha de hoy y las
 * piezas del activo).
 */
function usarVentanaDeDivision<T extends { cantidadTotal: number }>(
  activo: () => ActivoFicha | null,
  nueva: (hoy: string, piezas: number) => T,
  inicial: T,
) {
  const { config } = usarSesion();
  const formulario = usarFormulario();
  const edicion = ref(inicial) as Ref<T>;
  const ventanaAbierta = ref(false);

  function abrir(): void {
    const actual = activo();
    if (!actual) return;
    edicion.value = nueva(fechaDeHoyEn(config('core.regional.zona_horaria', 'America/Guatemala')), actual.cantidad);
    formulario.errores.value = {};
    ventanaAbierta.value = true;
  }

  return { edicion, ventanaAbierta, formulario, abrir, cerrar: () => (ventanaAbierta.value = false) };
}

/** Confirma con el resumen de lo que va a pasar. */
const confirmar = (titulo: string, mensaje: string, textoConfirmar: string): Promise<boolean> =>
  usarAvisos().confirmar({ titulo, mensaje, textoConfirmar });

/**
 * Dividir una parte del activo agrupado de la ficha en un activo nuevo. Revisa, confirma el efecto y manda;
 * `alCambiar` vuelve a traer la ficha.
 */
export function usarDivisionDeActivo(activo: () => ActivoFicha | null, alCambiar: () => Promise<void>) {
  const { edicion, ventanaAbierta, formulario, ...ventana } = usarVentanaDeDivision<EdicionDeDivision>(
    activo,
    edicionDeDivisionNueva,
    edicionDeDivisionNueva('', 2),
  );

  async function dividir(): Promise<void> {
    const actual = activo();
    formulario.errores.value = erroresDeDivision(edicion.value);
    if (!actual || Object.keys(formulario.errores.value).length > 0) return;
    const mensaje = mensajeDeDivision(descripcionDe(actual), edicion.value);
    if (!(await confirmar('Confirmar división', mensaje, 'Dividir'))) return;
    const solicitud = datosDeDivision(edicion.value);
    if (!(await formulario.enviar(() => apiDivisiones.dividir(actual.id, solicitud)))) return;
    ventanaAbierta.value = false;
    usarAvisos().exito('Activo dividido. Las piezas separadas quedaron en un activo nuevo.');
    await alCambiar();
  }

  return { edicion, ventanaAbierta, enviando: formulario.enviando, errores: formulario.errores, dividir, ...ventana };
}

/** Separar el activo agrupado de la ficha en activos de una pieza (un solo paso, con confirmación). */
export function usarSeparacionDeActivo(activo: () => ActivoFicha | null, alCambiar: () => Promise<void>) {
  const { edicion, ventanaAbierta, formulario, ...ventana } = usarVentanaDeDivision<EdicionDeSeparacion>(
    activo,
    edicionDeSeparacionNueva,
    edicionDeSeparacionNueva('', 2),
  );

  async function separar(): Promise<void> {
    const actual = activo();
    formulario.errores.value = erroresDeSeparacion(edicion.value);
    if (!actual || Object.keys(formulario.errores.value).length > 0) return;
    const mensaje = mensajeDeSeparacion(descripcionDe(actual), edicion.value);
    if (!(await confirmar('Confirmar separación', mensaje, 'Separar'))) return;
    const solicitud = datosDeSeparacion(edicion.value);
    if (!(await formulario.enviar(() => apiDivisiones.separar(actual.id, solicitud)))) return;
    ventanaAbierta.value = false;
    usarAvisos().exito(`Activo separado en ${actual.cantidad} activos de una pieza.`);
    await alCambiar();
  }

  return { edicion, ventanaAbierta, enviando: formulario.enviando, errores: formulario.errores, separar, ...ventana };
}
