import { computed, onScopeDispose, reactive } from 'vue';
import type { DteEmitido } from '../../servicios/dte-emitidos.api';
import { apiDocumentos } from '../../servicios/documentos.api';
import {
  busquedaDeFacturasVacia,
  consultaDeFacturas,
  resultadoDeFacturas,
  type BusquedaDeFacturas,
} from '../documentos/busqueda-de-facturas';
import { valoresDeLaFila } from './datos-de-la-bandeja';
import { ayudaDeLasFacturas, formatoDeOpcionDeFactura, opcionesDeFacturas } from './opciones-de-completar';

const ESPERA_DE_LA_BUSQUEDA_MS = 300;

/** El cliente de la nota, o consumidor final; sin cliente ni consumidor final no hay facturas que buscar. */
function clienteDeLaNota(nota: DteEmitido): { buscable: boolean; clienteId: string | null } {
  const clienteId = valoresDeLaFila(nota).clienteId;
  return { buscable: clienteId !== null || nota.tipoDeIdentificacion === 'cf', clienteId };
}

interface Busqueda {
  clienteId: string | null;
  texto: string;
  elegida: string | null;
  vigente: () => boolean;
}

/** Lee la página de facturas en `facturas`; `vigente` dice si sigue siendo la última búsqueda pedida. */
async function leerFacturas(facturas: BusquedaDeFacturas, { clienteId, texto, elegida, vigente }: Busqueda) {
  facturas.cargando = true;
  try {
    const pagina = await apiDocumentos.listar(consultaDeFacturas(clienteId, texto));
    if (!vigente()) return;
    const previa = { id: elegida, anteriores: facturas.elementos };
    Object.assign(facturas, resultadoDeFacturas(pagina, previa), { fallo: false });
  } catch {
    if (vigente()) Object.assign(facturas, { elementos: [], hayMas: false, fallo: true });
  } finally {
    if (vigente()) facturas.cargando = false;
  }
}

interface EstadoDeLaBusqueda {
  clienteId: string | null;
  buscable: boolean;
  texto: string;
  turno: number;
}

/** Una lectura nueva: la que llegue de una búsqueda anterior se descarta. */
async function leerDeLaNota(facturas: BusquedaDeFacturas, estado: EstadoDeLaBusqueda, elegida: string | null) {
  const mio = ++estado.turno;
  if (!estado.buscable) return void Object.assign(facturas, busquedaDeFacturasVacia());
  const { clienteId, texto } = estado;
  await leerFacturas(facturas, { clienteId, texto, elegida, vigente: () => mio === estado.turno });
}

/** Espera a que termine de escribir: sin texto (o al reintentar) busca de inmediato, con texto espera un momento. */
function usarEsperaDeLaBusqueda(leer: () => void) {
  let espera: ReturnType<typeof setTimeout> | undefined;
  const cancelar = (): void => clearTimeout(espera);
  onScopeDispose(cancelar);
  return {
    cancelar,
    programar(texto: string): void {
      cancelar();
      if (texto === '') leer();
      else espera = setTimeout(leer, ESPERA_DE_LA_BUSQUEDA_MS);
    },
  };
}

/**
 * Las facturas que una nota de la bandeja puede corregir: se buscan en el servidor por serie o número (con espera
 * mientras se escribe), así una factura antigua o de un cliente frecuente también se encuentra. Si la lectura falla
 * se dice, no se muestra vacía.
 */
export function usarFacturasDeLaNota(elegida: () => string | null) {
  const facturas = reactive<BusquedaDeFacturas>(busquedaDeFacturasVacia());
  const estado = { clienteId: null as string | null, buscable: false, texto: '', turno: 0 };
  const leer = (): Promise<void> => leerDeLaNota(facturas, estado, elegida());
  const espera = usarEsperaDeLaBusqueda(() => void leer());

  /** Con una nota nueva (o ninguna) empieza de cero. */
  function abrir(nota: DteEmitido | null): Promise<void> {
    espera.cancelar();
    Object.assign(facturas, busquedaDeFacturasVacia());
    Object.assign(estado, { texto: '', ...(nota ? clienteDeLaNota(nota) : { buscable: false, clienteId: null }) });
    return nota ? leer() : Promise.resolve();
  }

  /** Sin texto (o al reintentar) busca de inmediato; con texto, cuando termine de escribir. */
  function buscar(nuevo: string): void {
    estado.texto = nuevo;
    espera.programar(nuevo);
  }

  const opciones = computed(() => opcionesDeFacturas(facturas.elementos, formatoDeOpcionDeFactura));
  const ayuda = computed(() => ayudaDeLasFacturas(facturas, estado));
  return { facturas, opciones, ayuda, abrir, buscar };
}
