import { computed, onScopeDispose, reactive, watch } from 'vue';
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

/**
 * El cliente que escogió el usuario en la ventana o, si no, el de la nota (completado o propuesto), o consumidor final;
 * sin cliente ni consumidor final no hay facturas que buscar.
 */
function clienteDeLaNota(nota: DteEmitido, escogido: string | null): { buscable: boolean; clienteId: string | null } {
  const clienteId = escogido ?? valoresDeLaFila(nota).clienteId;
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

/** Las opciones del selector y la ayuda que se lee debajo. */
function usarTextosDeLasFacturas(facturas: BusquedaDeFacturas, estado: EstadoDeLaBusqueda) {
  return {
    opciones: computed(() => opcionesDeFacturas(facturas.elementos, formatoDeOpcionDeFactura)),
    ayuda: computed(() => ayudaDeLasFacturas(facturas, estado)),
  };
}

interface Lector {
  leer: () => Promise<void>;
  cancelar: () => void;
}

/** Deja la búsqueda en blanco para una nota nueva (o ninguna) y lee con su cliente. */
function abrirNota(facturas: BusquedaDeFacturas, estado: EstadoDeLaBusqueda, { leer, cancelar }: Lector) {
  return (nota: DteEmitido | null): Promise<void> => {
    cancelar();
    Object.assign(facturas, busquedaDeFacturasVacia());
    const cliente = nota ? clienteDeLaNota(nota, null) : { buscable: false, clienteId: null };
    Object.assign(estado, { texto: '', ...cliente });
    return nota ? leer() : Promise.resolve();
  };
}

/**
 * Las facturas que una nota de la bandeja puede corregir: se buscan en el servidor por serie o número (con espera
 * mientras se escribe), así una factura antigua o de un cliente frecuente también se encuentra. Si la lectura falla
 * se dice, no se muestra vacía. El cliente que se escoja en la ventana manda sobre el de la nota.
 */
export function usarFacturasDeLaNota(elegida: () => string | null, clienteEscogido: () => string | null = () => null) {
  const facturas = reactive<BusquedaDeFacturas>(busquedaDeFacturasVacia());
  const estado = { clienteId: null as string | null, buscable: false, texto: '', turno: 0 };
  const leer = (): Promise<void> => leerDeLaNota(facturas, estado, elegida());
  const espera = usarEsperaDeLaBusqueda(() => void leer());
  let notaActual: DteEmitido | null = null;
  const abrirLaNota = abrirNota(facturas, estado, { leer, cancelar: espera.cancelar });
  const abrir = (nota: DteEmitido | null): Promise<void> => abrirLaNota((notaActual = nota));
  watch(clienteEscogido, (escogido) => {
    if (!notaActual) return;
    espera.cancelar();
    Object.assign(estado, clienteDeLaNota(notaActual, escogido));
    void leer();
  });
  /** Sin texto (o al reintentar) busca de inmediato; con texto, cuando termine de escribir. */
  const buscar = (nuevo: string): void => {
    estado.texto = nuevo;
    espera.programar(nuevo);
  };
  return { facturas, ...usarTextosDeLasFacturas(facturas, estado), abrir, buscar };
}
