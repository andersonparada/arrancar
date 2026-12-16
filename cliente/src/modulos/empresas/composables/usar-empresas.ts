import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmpresas, type Empresa } from '../servicios/empresas.api';
import {
  avisoDeEmpresaCreada,
  datosDeLaEmpresa,
  edicionDe,
  senalarElMotivo,
  type EdicionDeEmpresa,
} from './edicion-de-empresa';
import { usarCargaInicial } from './usar-carga-inicial';
import { usarDatosDeEmpresa } from './usar-datos-de-empresa';

const guardarEmpresa = (edicion: EdicionDeEmpresa) =>
  (edicion.empresaId
    ? apiEmpresas.actualizar(edicion.empresaId, datosDeLaEmpresa(edicion))
    : apiEmpresas.crear(datosDeLaEmpresa(edicion))
  ).catch((error) => {
    throw senalarElMotivo(error);
  });

const listarEmpresas = () =>
  usarCarga(() => apiEmpresas.listar(), [] as Empresa[], 'No se pudieron cargar las empresas.');

interface FormularioDeEmpresa {
  edicion: Ref<EdicionDeEmpresa>;
  guardarDatos: (empresaId: string) => Promise<void>;
  recargar: () => Promise<void>;
}

/** Abrir la ventana y guardar: la empresa y, si ya existía, sus datos fiscales y su fecha de inicio. */
function usarFormularioDeEmpresa({ edicion, guardarDatos, recargar }: FormularioDeEmpresa) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  function abrir(empresa?: Empresa): void {
    edicion.value = edicionDe(empresa);
    errores.value = {};
  }

  /** La sesión se recarga para que el selector muestre la empresa nueva o su nombre nuevo. */
  async function guardar(): Promise<void> {
    const esNueva = edicion.value.empresaId === null;
    let avisosDelServidor: string[] = [];
    const empresaYDatos = async () => {
      const empresa = await guardarEmpresa(edicion.value);
      avisosDelServidor = empresa.avisos ?? [];
      if (!esNueva) await guardarDatos(empresa.id);
    };
    if (!(await enviar(empresaYDatos))) return;
    avisos.exito(esNueva ? avisoDeEmpresaCreada(sesion.esSuperacceso) : 'Empresa actualizada.');
    avisosDelServidor.forEach((aviso) => avisos.info(aviso));
    edicion.value.abierta = false;
    await Promise.all([recargar(), sesion.cargar()]);
  }

  return { enviando, errores, abrir, guardar };
}

/** Las empresas de la cuenta: listarlas, crearlas y editarlas en una ventana, con la carga inicial (cierre, reapertura, historial y balance). */
export function usarEmpresas() {
  const { datos: empresas, cargar, cargando, fallo } = listarEmpresas();
  const sesion = usarSesion();
  const intercambio = usarIntercambio(apiEmpresas.intercambio, async () => {
    await Promise.all([cargar(), sesion.cargar()]);
  });
  const edicion = ref<EdicionDeEmpresa>({ ...edicionDe(), abierta: false });
  const { carga, guardar: guardarDatos } = usarDatosDeEmpresa(edicion);
  const idEnEdicion = () => edicion.value.empresaId;
  const formulario = usarFormularioDeEmpresa({ edicion, guardarDatos, recargar: cargar });

  return {
    empresas,
    cargando,
    fallo,
    recargarLista: cargar,
    intercambio,
    edicion,
    carga,
    ...formulario,
    cargaInicial: usarCargaInicial(idEnEdicion, carga),
  };
}
