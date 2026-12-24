import { computed } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { hoyEnIso } from '../labores/formatos';
import { textoDeLaBarra } from './textos-del-dia';
import { diaAnteriorAnotado, propuestos, siguienteDia } from './semana-del-dia';
import { usarAltasDelDia } from './usar-altas-del-dia';
import { usarBorradorDelDia } from './usar-borrador-del-dia';
import { usarDiaDeCuadrilla } from './usar-dia-de-cuadrilla';
import { usarEnvioDelDia } from './usar-envio-del-dia';

type Base = ReturnType<typeof usarDiaDeCuadrilla>;

const vecindadDe = ({ cuadrilla }: Base) => ({
  departamentoCodigo: cuadrilla.value?.departamentoCodigo ?? null,
  municipioCodigo: cuadrilla.value?.municipioCodigo ?? null,
});

/** Lo que dice la barra fija y qué día se ofrece después de guardar. */
function usarResumen(base: Base, envio: ReturnType<typeof usarEnvioDelDia>) {
  const barra = computed(() => {
    const pantalla = base.pantalla.value;
    if (!pantalla) return '';
    return textoDeLaBarra(base.dia.value, { refs: propuestos(pantalla), fecha: diaAnteriorAnotado(pantalla) });
  });
  const siguiente = computed(() =>
    envio.resultado.value ? siguienteDia(envio.resultado.value.fecha, hoyEnIso()) : null,
  );
  return { barra, siguiente };
}

/** Todo lo de «El día de la cuadrilla»: qué se anota, el borrador, las altas y el guardado. */
export function usarPantallaDelDia() {
  let dejar = async (): Promise<boolean> => true;
  const base = usarDiaDeCuadrilla(() => dejar());
  const borrador = usarBorradorDelDia(base);
  dejar = borrador.dejar;
  onBeforeRouteLeave(() => borrador.dejar());
  const envio = usarEnvioDelDia(base, borrador);
  const altas = usarAltasDelDia({ consulta: base.consulta, dia: base.dia, vecindad: () => vecindadDe(base) });
  const { puede } = usarSesion();
  // Solo al guardar: deshabilitar al cargar le quita el foco a la fecha a media escritura («1» antes del «2»).
  const encabezadoBloqueado = computed(() => envio.guardando.value);

  return {
    ...base,
    borrador,
    envio,
    altas,
    encabezadoBloqueado,
    ...usarResumen(base, envio),
    puedeCrearCuadrillas: puede('planilla.cuadrillas.crear'),
    puedeVerLabores: puede('planilla.labores.ver'),
  };
}
