import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConexiones, type Certificador, type Conexion } from '../servicios/conexiones.api';
import {
  credencialesEscritas,
  edicionDe,
  nuevaEdicion,
  pasoTrasElegir,
  type EdicionDeConexion,
} from './edicion-de-conexion';

interface Opciones {
  certificadores: () => Certificador[];
  alCambiar: () => Promise<void>;
}

type Edicion = Ref<EdicionDeConexion>;

async function crear(edicion: Edicion, certificadores: Certificador[]): Promise<void> {
  const { certificador, nombre, uso } = edicion.value;
  const creada = await apiConexiones.crear({ certificador, nombre, uso });
  const elegido = certificadores.find((uno) => uno.clave === certificador);
  edicion.value = { ...edicion.value, conexionId: creada.id, paso: pasoTrasElegir(elegido) };
}

async function guardarDatos(edicion: Edicion): Promise<void> {
  const { conexionId, contrasena, credenciales } = edicion.value;
  const escritas = credencialesEscritas(credenciales);
  if (Object.keys(escritas).length > 0) {
    await apiConexiones.guardarCredenciales(conexionId!, { contrasena, credenciales: escritas });
  }
  edicion.value = { ...edicion.value, contrasena: '', credenciales: {}, paso: 'probar', prueba: null };
}

async function probar(edicion: Edicion): Promise<void> {
  const prueba = await apiConexiones.probar(edicion.value.conexionId!);
  edicion.value = { ...edicion.value, prueba };
}

const PASOS = { certificador: crear, datos: guardarDatos, probar };

/** Los tres pasos de «Conectar mi certificador». */
export function usarAsistente({ certificadores, alCambiar }: Opciones) {
  const edicion = ref<EdicionDeConexion>({ ...nuevaEdicion([]), abierta: false });
  const { enviando, errores, enviar } = usarFormulario();

  const abrir = (conexion?: Conexion) => {
    errores.value = {};
    edicion.value = conexion ? edicionDe(conexion) : nuevaEdicion(certificadores());
  };

  async function continuar(): Promise<void> {
    if (await enviar(() => PASOS[edicion.value.paso](edicion, certificadores()))) await alCambiar();
  }

  return { edicion, enviando, errores, abrir, continuar };
}
