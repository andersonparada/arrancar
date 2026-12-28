import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDescuentos, type Abono, type Descuento } from '../../servicios/descuentos.api';
import { apiTrabajadores } from '../../servicios/trabajadores.api';
import { firmasDeLaConstancia, sePuedeImprimirLaConstancia } from './constancia-de-abono';

interface Constancia {
  descuento: Descuento;
  abono: Abono;
  /** Quien devolvió el dinero; vacío si no se pudo traer: entonces no se ofrece imprimir. */
  persona: string;
}

/** El nombre de quien devuelve viene con el descuento; si faltara, se pide su ficha por el id. */
const nombreDe = async ({ trabajadorNombre, trabajadorId }: Descuento): Promise<string> =>
  trabajadorNombre ||
  apiTrabajadores.obtener(trabajadorId).then(
    (ficha) => ficha.trabajador.nombre,
    () => '',
  );

/** Trae el abono y su descuento para imprimir la constancia; sin abono vigente de efectivo no hay constancia. */
export function usarConstanciaDeAbono(descuentoId: string, abonoId: string) {
  const sesion = usarSesion();
  const { datos, cargando } = usarCarga<Constancia | null>(
    async () => {
      const [descuento, abonos] = await Promise.all([
        apiDescuentos.obtener(descuentoId),
        apiDescuentos.listarAbonos(descuentoId),
      ]);
      const abono = abonos.find((candidato) => candidato.id === abonoId && candidato.forma === 'efectivo');
      return abono ? { descuento, abono, persona: await nombreDe(descuento) } : null;
    },
    null,
    'No se pudo cargar la constancia.',
  );
  const persona = (): string => datos.value?.persona ?? '';
  const imprimible = (): boolean => !!datos.value && sePuedeImprimirLaConstancia(datos.value.abono, persona());
  const firmas = (): string[] =>
    firmasDeLaConstancia({
      persona: persona(),
      esDevolucion: datos.value?.abono.tipo === 'reintegro',
      conTestigo: sesion.config('planilla.anticipos.testigo_en_constancia', false),
    });
  return { constancia: datos, cargando, persona, imprimible, firmas };
}
