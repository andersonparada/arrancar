import { reactive } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';
import { juntar, opcionesDeConceptos, opcionesDeCuentas, solicitudDeOrigenes, type OpcionDeOrigen } from './origenes';

export interface EstadoDeOrigenes {
  rubro: Rubro | null;
  cargando: boolean;
  admite: { cuentas: boolean; conceptos: boolean };
  cuentas: OpcionDeOrigen[];
  conceptos: OpcionDeOrigen[];
  marcadas: { cuentas: string[]; conceptos: string[] };
  motivo: string;
}

const vacio = (rubro: Rubro | null = null): EstadoDeOrigenes => ({
  ...{ rubro, cargando: !!rubro, admite: { cuentas: false, conceptos: false }, motivo: '' },
  ...{ cuentas: [], conceptos: [], marcadas: { cuentas: [], conceptos: [] } },
});

async function traer(rubro: Rubro): Promise<Partial<EstadoDeOrigenes>> {
  const [ligados, disponibles] = await Promise.all([apiRubros.origenes(rubro.id), apiRubros.origenesDisponibles()]);
  return {
    admite: ligados.admite,
    cuentas: juntar(opcionesDeCuentas(disponibles), opcionesDeCuentas(ligados)),
    conceptos: juntar(opcionesDeConceptos(disponibles), opcionesDeConceptos(ligados)),
    marcadas: { cuentas: ligados.cuentas.map((c) => c.id), conceptos: ligados.conceptos.map((c) => c.id) },
    cargando: false,
  };
}

/** La ventana que liga a un rubro las cuentas y los conceptos de donde sale lo que de verdad pasó. */
export function usarOrigenes() {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const estado = reactive<EstadoDeOrigenes>(vacio());
  const cerrar = () => Object.assign(estado, vacio());

  async function abrir(rubro: Rubro): Promise<void> {
    errores.value = {};
    Object.assign(estado, vacio(rubro));
    if (!(await enviar(async () => Object.assign(estado, await traer(rubro))))) cerrar();
  }

  async function guardar(): Promise<void> {
    const { rubro, admite, marcadas, motivo } = estado;
    if (!rubro) return;
    const solicitud = solicitudDeOrigenes(admite, marcadas, motivo);
    if (!(await enviar(() => apiRubros.guardarOrigenes(rubro.id, solicitud)))) return;
    avisos.exito('Guardado.');
    cerrar();
  }

  return { estado, enviando, errores, abrir, cerrar, guardar };
}
