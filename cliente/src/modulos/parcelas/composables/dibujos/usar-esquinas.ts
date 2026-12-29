import { ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';
import { caminataNueva, type Caminata, type Envio } from './caminata';
import { dibujoPendienteDe, type AlmacenDeDibujoPendiente } from './dibujo-pendiente';

export const envioNuevo = (): Envio => ({ claveDeIdempotencia: crypto.randomUUID(), hechoEl: hoyEnIso() });

interface Guardado {
  caminata: ShallowRef<Caminata>;
  envio: Ref<Envio | null>;
}

function guardarCadaCambio(
  almacen: AlmacenDeDibujoPendiente,
  { caminata, envio }: Guardado,
  parcela: { id: string; codigo: () => string },
): void {
  watch(caminata, (actual) => {
    if (actual.esquinas.length === 0) return almacen.borrar();
    envio.value ??= envioNuevo();
    const datos = { parcelaId: parcela.id, parcelaCodigo: parcela.codigo(), caminata: actual, envio: envio.value };
    almacen.guardar(datos);
  });
}

/** Lo que quedó sin enviar en esta pestaña: de esta parcela o de otra. */
function leerPendiente(almacen: AlmacenDeDibujoPendiente, parcelaId: string) {
  const previo = almacen.leer();
  if (!previo) return { propio: null, ajeno: null };
  const esPropio = previo.parcelaId === parcelaId;
  return { propio: esPropio ? previo : null, ajeno: esPropio ? null : previo };
}

/** Las esquinas y el pendiente de la pestaña: cada cambio se guarda para que una recarga no borre el trabajo. */
export function usarEsquinas(parcelaId: string, codigo: () => string) {
  const sesion = usarSesion();
  const almacen = dibujoPendienteDe(() => ({ usuarioId: sesion.usuario?.id, empresaId: sesion.empresa?.id }));
  const previo = leerPendiente(almacen, parcelaId);
  const { propio } = previo;
  const caminata = shallowRef<Caminata>(propio?.caminata ?? caminataNueva());
  const envio = ref<Envio | null>(propio?.envio ?? null);
  /** El pendiente de otra parcela: se avisa antes de pisarlo. */
  const ajeno = ref(previo.ajeno);
  guardarCadaCambio(almacen, { caminata, envio }, { id: parcelaId, codigo });

  function olvidar(): void {
    almacen.borrar();
    caminata.value = caminataNueva();
    envio.value = null;
    ajeno.value = null;
  }

  /** Cambiar las esquinas cambia el contenido: el envío lleva una clave nueva. */
  function cambiar(nueva: Caminata): void {
    envio.value = null;
    caminata.value = nueva;
  }

  return { caminata, envio, ajeno, cambiar, olvidar };
}
