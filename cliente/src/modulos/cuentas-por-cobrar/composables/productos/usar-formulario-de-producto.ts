import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiProductos, type DatosProducto, type Producto } from '../../servicios/productos.api';
import { datosDeProducto, edicionDe } from './edicion-de-producto';

const guardarProducto = (id: string | null, datos: DatosProducto) =>
  id ? apiProductos.actualizar(id, datos) : apiProductos.crear(datos);

/** Registrar un producto o editarlo en página completa; sin id es nuevo. */
export function usarFormularioDeProducto(productoId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { datos: edicion, cargando } = usarCarga(
    async () => edicionDe(productoId ? await apiProductos.obtener(productoId) : undefined),
    edicionDe(),
    'No se pudo cargar el producto.',
  );

  /** @returns El producto guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Producto | null> {
    let guardado: Producto | null = null;
    const aceptado = await enviar(async () => {
      guardado = await guardarProducto(productoId, datosDeProducto(edicion.value));
    });
    if (aceptado) avisos.exito(productoId ? 'Producto actualizado.' : 'Producto registrado.');
    return guardado;
  }

  return { edicion, cargando, enviando, errores, guardar };
}
