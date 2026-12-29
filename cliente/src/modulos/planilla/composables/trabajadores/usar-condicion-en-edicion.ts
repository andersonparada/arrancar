import { computed, type Ref } from 'vue';
import { sinSalarioBase, unidadSegunElTipo } from '../puestos/opciones-de-puesto';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Puesto, TipoDePago } from '../../servicios/puestos.api';
import {
  condicionAlElegirPuesto,
  copiarDelPuesto,
  diferenciasConElPuesto,
  type EdicionDeCondicion,
} from './edicion-de-condicion';

/**
 * El puesto llena la condición y se marca lo que la persona cambia: elegir el puesto copia sus valores (y propone el
 * grupo de pago si solo uno encaja), y `diferencias` dice en qué se aparta del puesto, para mostrar «Ajustada».
 */
export function usarCondicionEnEdicion(
  edicion: Ref<EdicionDeCondicion>,
  referencias: { puestos: Ref<Puesto[]>; grupos: Ref<GrupoDePago[]> },
  verMontos: boolean,
) {
  const puesto = computed(() => referencias.puestos.value.find((p) => p.id === edicion.value.puestoId) ?? null);
  const diferencias = computed(() => diferenciasConElPuesto(edicion.value, puesto.value, verMontos));

  function elegirPuesto(puestoId: string | null): void {
    const elegido = referencias.puestos.value.find((candidato) => candidato.id === puestoId);
    edicion.value = condicionAlElegirPuesto(edicion.value, elegido, referencias.grupos.value);
  }

  /** Deshace todos los ajustes: la condición vuelve a ser igual al puesto. */
  function volverAlPuesto(): void {
    if (puesto.value) edicion.value = copiarDelPuesto(edicion.value, puesto.value);
  }

  function cambiarTipoDePago(tipo: TipoDePago): void {
    edicion.value.tipoDePago = tipo;
    edicion.value.unidadDelSalario = unidadSegunElTipo(edicion.value.unidadDelSalario, tipo);
    if (sinSalarioBase(tipo)) edicion.value.salarioBase = '';
  }

  return { puesto, diferencias, elegirPuesto, volverAlPuesto, cambiarTipoDePago };
}
