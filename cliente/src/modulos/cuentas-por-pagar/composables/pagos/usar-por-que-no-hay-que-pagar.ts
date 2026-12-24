import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCuentasPorPagar } from '../../servicios/cuentas-por-pagar.api';
import type { ConsultaDeDocumentos } from '../../servicios/tipos';
import { motivosSinPagos, nadaEsperaPago, type DocumentosDetenidos } from './por-que-no-hay-que-pagar';

const NADA: DocumentosDetenidos = { porCompletar: 0, porAutorizar: 0, sinContrasena: 0 };

async function contar(consulta: ConsultaDeDocumentos): Promise<number> {
  return (await apiCuentasPorPagar.listar({ ...consulta, limite: 1 })).total;
}

async function contarDetenidos(): Promise<DocumentosDetenidos> {
  const [porCompletar, porAutorizar, sinContrasena] = await Promise.all([
    contar({ estado: 'pendiente' }),
    contar({ estado: 'registrado' }),
    contar({ estado: 'autorizado', sinContrasena: true, estadoDePago: 'pendiente' }),
  ]);
  return { porCompletar, porAutorizar, sinContrasena };
}

/** Los motivos para quien puede ver los documentos; sin ese permiso no se pide nada. */
export function usarPorQueNoHayQuePagar() {
  const sesion = usarSesion();
  const puedeVer = sesion.puede('cuentas-por-pagar.documentos.ver');
  const { datos, cargando, fallo } = usarCarga(
    () => (puedeVer ? contarDetenidos() : Promise.resolve(NADA)),
    NADA,
    'No se pudo revisar los documentos pendientes.',
  );
  const motivos = computed(() => motivosSinPagos(datos.value, (permiso) => sesion.puede(permiso)));
  const nadaDetenido = computed(() =>
    nadaEsperaPago({ traido: puedeVer && !cargando.value && !fallo.value, motivos: motivos.value }),
  );
  return { puedeVer, motivos, nadaDetenido };
}
