import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos, type Presupuesto } from '../../servicios/presupuestos.api';
import { sumarMeses } from './meses';

const avisoDeOmitidos = (omitidos: number) =>
  omitidos === 0 ? '' : ` No pasaron ${omitidos} renglones: eran de rubros inactivos o se habían reducido a cero.`;

/** «Copiar»: un borrador nuevo con lo vigente, corrido a otro mes de inicio. */
export function usarCopia() {
  const avisos = usarAvisos();
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, id: '', nombre: '', mesInicial: '' });

  function abrir(origen: Presupuesto): void {
    errores.value = {};
    const mesInicial = sumarMeses(origen.mesInicial, origen.meses);
    edicion.value = { abierta: true, id: origen.id, nombre: `${origen.nombre} (copia)`, mesInicial };
  }

  async function guardar(): Promise<void> {
    const { id, nombre, mesInicial } = edicion.value;
    let nuevo = '';
    let omitidos = 0;
    const copiar = async () => {
      const copia = await apiPresupuestos.copiar(id, { nombre, mesInicial });
      [nuevo, omitidos] = [copia.presupuesto.id, copia.omitidos];
    };
    if (!(await enviar(copiar))) return;
    edicion.value.abierta = false;
    avisos.exito(`Copiado como borrador.${avisoDeOmitidos(omitidos)}`);
    await router.push({ name: 'presupuestos.presupuestos.ficha', params: { presupuestoId: nuevo } });
  }

  return { edicion, enviando, errores, abrir, guardar };
}
