import { crearErrores } from '@/modulos/core/composables/usar-formulario';
import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiBajas, type Baja } from '../../servicios/bajas.api';
import type { Inventario, PropuestaDeBaja, PropuestaDeTraslado } from '../../servicios/inventarios.api';
import { fechaDeHoyEn } from '../activos/fecha-de-hoy';
import { usarTrasladoDeActivos } from '../traslados/usar-traslado-de-activo';
import {
  bajasDeFaltantes,
  avisosSinRepetir,
  bajasPropuestas,
  faltantesAbiertos,
  type EdicionDeFaltantes,
  erroresDeFaltantes,
  faltantesVacios,
  mensajeDeFaltantes,
  trasladosPorDestino,
} from './propuestas-de-inventario';

/** Cuáles faltantes se dan de baja: por omisión todos; quien revisa puede quitar los que no. */
function usarSeleccion(inventario: Ref<Inventario | null>) {
  const quitados = ref(new Set<string>());
  watch(inventario, () => (quitados.value = new Set()));
  const propuestas = computed(() => bajasPropuestas(inventario.value?.propuestas ?? []));
  const elegidas = computed(() => propuestas.value.filter((propuesta) => !quitados.value.has(propuesta.activoId)));

  function alternar(activoId: string): void {
    const nuevo = new Set(quitados.value);
    if (!nuevo.delete(activoId)) nuevo.add(activoId);
    quitados.value = nuevo;
  }

  return { propuestas, elegidas, alternar, estaElegida: (id: string) => !quitados.value.has(id) };
}

/** Muestra los avisos fiscales de las bajas hechas, sin repetir los iguales. */
function mostrarAvisosDeBajas(hechas: Baja[]): void {
  for (const aviso of avisosSinRepetir(hechas)) usarAvisos().info(aviso.mensaje);
}

/** Manda las bajas una por una; si una falla, para y dice cuántas se hicieron y cuál falló. Siempre muestra los avisos de las hechas. */
async function mandarBajas(bajas: ReturnType<typeof bajasDeFaltantes>, codigos: string[]): Promise<boolean> {
  const hechas: Baja[] = [];
  try {
    for (const baja of bajas) hechas.push(await apiBajas.registrar(baja));
    return true;
  } catch (error) {
    const motivo = error instanceof Error ? error.message : 'Error desconocido.';
    usarAvisos().error(
      `Se dieron de baja ${hechas.length} de ${bajas.length}. Falló ${codigos[hechas.length]}: ${motivo}`,
    );
    return false;
  } finally {
    mostrarAvisosDeBajas(hechas);
  }
}

const confirmarBajas = (mensaje: string): Promise<boolean> =>
  usarAvisos().confirmar({ titulo: 'Confirmar bajas', mensaje, textoConfirmar: 'Dar de baja', peligroso: true });

/** Confirma con el resumen y da de baja las propuestas elegidas; `null` si no se confirmó, o si todas salieron o no. */
async function darDeBajaLasElegidas(
  elegidas: PropuestaDeBaja[],
  contexto: { inventarioId: string; edicion: EdicionDeFaltantes },
): Promise<boolean | null> {
  if (!(await confirmarBajas(mensajeDeFaltantes(elegidas, contexto.edicion)))) return null;
  const todas = await mandarBajas(
    bajasDeFaltantes(elegidas, contexto),
    elegidas.map((propuesta) => propuesta.codigo),
  );
  if (todas) usarAvisos().exito(`Se dieron de baja ${elegidas.length} faltantes.`);
  return todas;
}

interface EstadoDeFaltantes {
  seleccion: ReturnType<typeof usarSeleccion>;
  edicion: Ref<EdicionDeFaltantes>;
  errores: Ref<Record<string, string>>;
  enviando: Ref<boolean>;
}

/** Revisa lo escrito, da de baja las elegidas y deja la ventana y el inventario como corresponde. */
function usarGuardadoDeFaltantes(
  inventario: Ref<Inventario | null>,
  estado: EstadoDeFaltantes,
  recargar: () => Promise<void>,
) {
  const { seleccion, edicion, errores, enviando } = estado;
  return async function guardar(): Promise<void> {
    const actual = inventario.value;
    errores.value = erroresDeFaltantes(edicion.value);
    if (!actual || Object.keys(errores.value).length) return;
    enviando.value = true;
    const contexto = { inventarioId: actual.id, edicion: edicion.value };
    const resultado = await darDeBajaLasElegidas(seleccion.elegidas.value, contexto);
    enviando.value = false;
    if (resultado === null) return;
    if (resultado) edicion.value.abierta = false;
    await recargar();
  };
}

/** La ventana de «Dar de baja los faltantes»: una fecha, una descripción y quién autoriza para todos los elegidos. */
function usarBajasPorFaltante(inventario: Ref<Inventario | null>, recargar: () => Promise<void>) {
  const { config } = usarSesion();
  const estado = {
    seleccion: usarSeleccion(inventario),
    edicion: ref(faltantesVacios()),
    errores: crearErrores(),
    enviando: ref(false),
  };

  function abrir(): void {
    const hoy = fechaDeHoyEn(config('core.regional.zona_horaria', 'America/Guatemala'));
    estado.edicion.value = faltantesAbiertos(inventario.value, hoy);
    estado.errores.value = {};
  }

  const { seleccion, ...resto } = estado;
  return { ...seleccion, ...resto, abrir, guardar: usarGuardadoDeFaltantes(inventario, estado, recargar) };
}

/** Lo que el inventario cerrado propone hacer: dar de baja los faltantes y trasladar lo hallado en otra localidad. */
export function usarPropuestasDeInventario(inventario: Ref<Inventario | null>, recargar: () => Promise<void>) {
  const traslado = usarTrasladoDeActivos(recargar);
  const destinos = computed(() => trasladosPorDestino(inventario.value?.propuestas ?? []));

  function trasladar(destinoId: string, lista: PropuestaDeTraslado[]): Promise<void> {
    const activos = lista.map((p) => ({ id: p.activoId, codigo: p.codigo, descripcion: p.descripcion }));
    return traslado.abrir(activos, { inventarioId: inventario.value?.id ?? '', localidadId: destinoId });
  }

  return {
    bajas: usarBajasPorFaltante(inventario, recargar),
    traslado,
    destinos,
    trasladar,
    hayPropuestas: computed(() => (inventario.value?.propuestas.length ?? 0) > 0),
  };
}
