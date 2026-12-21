import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDescuentos, type Abono, type Descuento } from '../../servicios/descuentos.api';
import { usarPersonasDeDescuentos } from './usar-lista-de-descuentos';

interface Constancia {
  descuento: Descuento;
  abono: Abono;
}

/** Trae el abono y su descuento para imprimir la constancia; sin abono vigente de efectivo no hay constancia. */
export function usarConstanciaDeAbono(descuentoId: string, abonoId: string) {
  const personas = usarPersonasDeDescuentos(null);
  const { datos, cargando } = usarCarga<Constancia | null>(
    async () => {
      const [descuento, abonos] = await Promise.all([
        apiDescuentos.obtener(descuentoId),
        apiDescuentos.listarAbonos(descuentoId),
      ]);
      const abono = abonos.find((candidato) => candidato.id === abonoId && candidato.forma === 'efectivo');
      return abono ? { descuento, abono } : null;
    },
    null,
    'No se pudo cargar la constancia.',
  );
  const persona = computed(() => (datos.value ? personas.nombreDe(datos.value.descuento.trabajadorId) : ''));
  return { constancia: datos, cargando, persona };
}
