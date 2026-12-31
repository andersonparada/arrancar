import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { sinAviso, usarFormulario, crearErrores } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import { apiFacturaElectronica } from '../../servicios/factura-electronica.api';
import type { Venta } from '../../servicios/ventas.api';
import { hashDeLaOperacion } from '../hash-de-autorizacion';
import type { Credenciales } from '../usar-cobro';
import {
  enBase64,
  faltanEnElCierre,
  faltanEnLaSustituta,
  type CierreEscrito,
  type SustitutaEscrita,
} from './rechazada';

/** La autorización liga el cierre a esta venta y a su total, y con ella se cierra. */
async function cerrarConAutorizacion(venta: Venta, cierre: CierreEscrito, credenciales: Credenciales) {
  const comun = { accion: 'cerrar_sin_factura' as const, cajaId: venta.cajaId, monto: venta.total };
  const hashDeOperacion = await hashDeLaOperacion({ ...comun, referencia: venta.id });
  const { autorizacionId } = await apiAutorizaciones.solicitar({ ...comun, ...credenciales, hashDeOperacion });
  return apiFacturaElectronica.cerrarSinFactura(venta.id, {
    motivo: cierre.motivo.trim(),
    constancia: await enBase64(cierre.constancia!),
    nombre: cierre.constancia!.name,
    autorizacionId,
  });
}

async function cerrarYAvisar(venta: Venta, cierre: CierreEscrito, credenciales: Credenciales): Promise<void> {
  avisarDe(await cerrarConAutorizacion(venta, cierre, credenciales), 'La venta quedó cerrada sin factura válida.');
}

function usarSustitutaExterna(venta: () => Venta, alCambiar: () => Promise<void>) {
  const formulario = usarFormulario();
  const faltantes = crearErrores();
  const abierta = ref(false);

  async function registrar(datos: SustitutaEscrita): Promise<void> {
    faltantes.value = faltanEnLaSustituta(datos);
    if (Object.keys(faltantes.value).length) return;
    const hecho = await formulario.enviar(async () => {
      const respuesta = await apiFacturaElectronica.registrarSustituta(venta().id, datos);
      avisarDe(respuesta, 'La factura sustituta quedó registrada.');
    });
    if (!hecho) return;
    abierta.value = false;
    await alCambiar();
  }

  return { abierta, faltantes, registrar, enviando: formulario.enviando, errores: formulario.errores };
}

function usarCierre(venta: () => Venta, alCambiar: () => Promise<void>) {
  const formulario = usarFormulario();
  const faltantes = crearErrores();
  const abierta = ref(false);
  const porAutorizar = ref<CierreEscrito | null>(null);

  function pedirAutorizacion(cierre: CierreEscrito): void {
    faltantes.value = faltanEnElCierre(cierre);
    if (!Object.keys(faltantes.value).length) porAutorizar.value = { ...cierre };
  }

  async function cerrar(credenciales: Credenciales): Promise<void> {
    const cierre = porAutorizar.value!;
    const hecho = await formulario.enviar(() => cerrarYAvisar(venta(), cierre, credenciales));
    if (!hecho) return;
    porAutorizar.value = null;
    abierta.value = false;
    await alCambiar();
  }

  const abrir = () => {
    faltantes.value = sinAviso({});
    abierta.value = true;
  };
  const { enviando, errores } = formulario;
  return { abierta, abrir, faltantes, porAutorizar, pedirAutorizacion, cerrar, enviando, errores };
}

function avisarDe(venta: Venta, exito: string): void {
  const avisos = usarAvisos();
  avisos.exito(exito);
  venta.avisos?.forEach((aviso) => avisos.info(aviso));
}

export const usarRechazada = (venta: () => Venta, alCambiar: () => Promise<void>) => ({
  sustituta: usarSustitutaExterna(venta, alCambiar),
  cierre: usarCierre(venta, alCambiar),
});
