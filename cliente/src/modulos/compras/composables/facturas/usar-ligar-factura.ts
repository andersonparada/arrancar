import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFacturas, type FacturaPorLigar } from '../../servicios/facturas.api';
import { apiOrdenes, type Orden } from '../../servicios/ordenes.api';
import { datosDeLiga, faltantesDeLiga, ligaNueva, type FormularioDeLiga } from './edicion-de-liga';

function usarPorLigar(ordenId: string) {
  const edicion = ref<FormularioDeLiga>(ligaNueva(undefined, []));
  const orden = ref<Orden | null>(null);
  const carga = usarCarga<FacturaPorLigar[]>(
    async () => {
      orden.value = await apiOrdenes.obtener(ordenId);
      const documentos = await apiFacturas.porLigar(ordenId);
      edicion.value = ligaNueva(documentos[0], orden.value.lineas);
      return documentos;
    },
    [],
    'No se pudieron abrir las facturas del proveedor.',
  );
  const documento = computed(() => carga.datos.value.find((d) => d.documentoId === edicion.value.documentoId));
  const elegir = (documentoId = '') => {
    const elegido = carga.datos.value.find((d) => d.documentoId === documentoId);
    edicion.value = ligaNueva(elegido, orden.value?.lineas ?? []);
  };
  return { edicion, orden, documentos: carga.datos, documento, elegir, cargando: carga.cargando, fallo: carga.fallo };
}

export function usarLigarFactura(ordenId: string) {
  const base = usarPorLigar(ordenId);
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  // La misma para los reintentos de este documento: con mala señal no se liga dos veces.
  const claveDeIdempotencia = crypto.randomUUID();

  async function guardar(): Promise<void> {
    const documento = base.documento.value;
    if (!documento) return;
    errores.value = faltantesDeLiga(base.edicion.value, documento.tipo);
    if (Object.keys(errores.value).length) return;
    const datos = datosDeLiga(base.edicion.value, { ordenId, tipo: documento.tipo, claveDeIdempotencia });
    const listo = await enviar(async () => {
      const hecha = await apiFacturas.ligar(documento.documentoId, datos);
      avisos.exito(['Quedó ligada a la orden.', ...hecha.avisos].join(' '));
    });
    if (listo) await router.replace({ name: 'compras.ordenes.ficha', params: { ordenId } });
  }

  return { ...base, guardar, enviando, errores };
}
