import { computed } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { hoyEnIso } from '../labores/formatos';
import { seEscribe } from './dia-guardado';
import { conSinMarcar } from './sin-marcar-del-dia';
import { textoDeLaBarra } from './textos-del-dia';
import { siguienteDia } from './semana-del-dia';
import { usarAvisosDeCaptura } from './usar-avisos-de-captura';
import { usarAltasDelDia } from './usar-altas-del-dia';
import { usarAnulacionDelDia } from './usar-anulacion-del-dia';
import { usarBorradorDelDia } from './usar-borrador-del-dia';
import { usarComparacionDelDia } from './usar-comparacion-del-dia';
import { usarDiaDeCuadrilla } from './usar-dia-de-cuadrilla';
import { usarEnvioDelDia } from './usar-envio-del-dia';
import { usarSemanaDelDia } from './usar-semana-del-dia';

type Base = ReturnType<typeof usarDiaDeCuadrilla>;

const vecindadDe = ({ cuadrilla }: Base) => ({
  departamentoCodigo: cuadrilla.value?.departamentoCodigo ?? null,
  municipioCodigo: cuadrilla.value?.municipioCodigo ?? null,
});

/** Lo que dice la barra fija y qué día se ofrece después de guardar. */
function usarResumen(base: Base, envio: ReturnType<typeof usarEnvioDelDia>) {
  const barra = computed(() => {
    const { ultimoConGente = null, gentePosteriorDesde } = base.pantalla.value ?? {};
    return conSinMarcar(textoDeLaBarra(base.dia.value, ultimoConGente, gentePosteriorDesde), base.dia.value);
  });
  const primerDia = computed(() => base.pantalla.value?.ultimoConGente === null && !base.guardado.value);
  const siguiente = computed(() =>
    envio.resultado.value ? siguienteDia(envio.resultado.value.fecha, hoyEnIso()) : null,
  );
  return { barra, primerDia, siguiente, captura: usarAvisosDeCaptura(base.dia, base.formas, envio.impide) };
}

/** Un enlace desde los pendientes (`?dia=…`) abre ese día: su cuadrilla, su finca y su fecha. */
function abrirElEnlazado({ cuadrillaId, fecha, enlazado }: Base): void {
  const diaId = useRoute()?.query.dia;
  if (typeof diaId !== 'string') return;
  apiDiasDeCuadrilla
    .obtener(diaId)
    .then((dia) => {
      enlazado.value = dia;
      cuadrillaId.value = dia.cuadrillaId;
      fecha.value = dia.fecha;
    })
    .catch(() => usarAvisos().error('No se pudo abrir ese día. Elija la cuadrilla y la fecha.'));
}

/** Lo que se puede hacer con un día que ya está anotado. */
function usarDiaYaAnotado(base: Base) {
  const { puede } = usarSesion();
  const puedeEditar = puede('planilla.dias-de-cuadrilla.editar');
  const recargarEntero = () => base.recargar(true);
  const escribible = computed(
    () => Boolean(base.pantalla.value) && seEscribe(base.pantalla.value!, base.guardado.value, puedeEditar),
  );
  return {
    escribible,
    recargarEntero,
    anulacion: usarAnulacionDelDia(base.guardado, recargarEntero),
    comparacion: usarComparacionDelDia(base.consulta, recargarEntero),
    puedeAnular: puede('planilla.dias-de-cuadrilla.anular'),
  };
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
  abrirElEnlazado(base);
  // Solo al guardar: deshabilitar al cargar le quita el foco a la fecha a media escritura («1» antes del «2»).
  const encabezadoBloqueado = computed(() => envio.guardando.value);

  return {
    ...base,
    borrador,
    envio,
    altas,
    encabezadoBloqueado,
    ...usarResumen(base, envio),
    ...usarDiaYaAnotado(base),
    semana: usarSemanaDelDia(base.pantalla, envio.resultado),
    puedeCrearCuadrillas: puede('planilla.cuadrillas.crear'),
    puedeVerLabores: puede('planilla.labores.ver'),
  };
}
