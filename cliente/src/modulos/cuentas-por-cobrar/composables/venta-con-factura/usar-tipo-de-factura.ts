import { computed, reactive, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiVentas } from '../../servicios/ventas.api';
import type { TipoDeFactura, TiposDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import type { FacturaEnEdicion } from './edicion-de-factura';
import { avisoDelTipo, opcionesDelTipo, tipoAProponer } from './tipos-segun-regimen';

/** Cada empresa recuerda el suyo: quien lleva varias no arrastra el de una a otra. */
const claveDelRecuerdo = (empresaId: string) => `arrancar.venta-con-factura.tipo.${empresaId}`;

type Factura = Ref<FacturaEnEdicion>;

export type PedirTipos = (fecha: string) => Promise<TiposDeFactura>;

/** Lo que dice el servidor para la fecha de emisión; una respuesta atrasada no pisa a la siguiente. */
function usarTiposDeLaFecha(factura: Factura, pedir: PedirTipos) {
  const tipos = ref<TiposDeFactura | null>(null);
  const fallo = ref(false);
  let pedido = 0;
  async function cargar(): Promise<void> {
    const fecha = factura.value.fechaDeEmision;
    const propio = ++pedido;
    fallo.value = false;
    if (!fecha) return;
    try {
      const leidos = await pedir(fecha);
      if (propio === pedido) tipos.value = leidos;
    } catch {
      if (propio === pedido) [tipos.value, fallo.value] = [null, true];
    }
  }
  watch(() => factura.value.fechaDeEmision, cargar, { immediate: true });
  return { tipos, fallo, cargar };
}

/** Propone el tipo mientras no se elija a mano, con el último que usó esta empresa. */
function usarPropuesta(factura: Factura, tipos: Ref<TiposDeFactura | null>) {
  const recuerdo = claveDelRecuerdo(usarSesion().empresa?.id ?? '');
  const aMano = ref(false);
  const proponer = () => {
    if (aMano.value || !tipos.value) return;
    factura.value.tipoDte = tipoAProponer(tipos.value, localStorage.getItem(recuerdo));
  };
  watch([tipos, factura], proponer);
  function elegir(tipo: TipoDeFactura | ''): void {
    factura.value.tipoDte = tipo;
    aMano.value = true;
    if (tipo && tipos.value?.ofrecidos.includes(tipo)) localStorage.setItem(recuerdo, tipo);
  }
  /** Para la factura siguiente: se vuelve a proponer. */
  function reiniciar(): void {
    aMano.value = false;
    proponer();
  }
  return { elegir, reiniciar };
}

/**
 * El tipo de la factura: se propone según el régimen de la fecha mientras no se elija a mano; el elegido a mano no se
 * cambia solo (si deja de caber, se avisa).
 */
export function usarTipoDeFactura(factura: Factura, pedir: PedirTipos = (fecha) => apiVentas.tiposDeFactura(fecha)) {
  const { tipos, fallo, cargar } = usarTiposDeLaFecha(factura, pedir);
  const conOtros = ref(false);
  const { elegir, reiniciar } = usarPropuesta(factura, tipos);
  return reactive({
    opciones: computed(() => opcionesDelTipo(tipos.value, factura.value.tipoDte, conOtros.value)),
    aviso: computed(() => avisoDelTipo(tipos.value, factura.value.tipoDte)),
    avisoDeMesCerrado: computed(() => tipos.value?.avisoDeMesCerrado ?? null),
    motivo: computed(() => tipos.value?.motivoSinTipos ?? null),
    puedeVerOtros: computed(() => !conOtros.value && !!tipos.value && tipos.value.ofrecidos.length > 0),
    fallo,
    cargar,
    elegir,
    verOtros: () => (conOtros.value = true),
    reiniciar: () => ((conOtros.value = false), reiniciar()),
  });
}

export type TipoDeLaFactura = ReturnType<typeof usarTipoDeFactura>;
