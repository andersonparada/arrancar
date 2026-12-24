import { computed, reactive, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { fechaDeHoy } from '../dinero';
import { edicionDePagoVacia, type EdicionDePago } from './edicion-de-pago';
import type { MediosDePago } from '../../servicios/tipos-de-pagos';
import { formasDisponibles, opcionesDeChequeras, opcionesDeCuentas, opcionesDeTarjetas } from './opciones-del-pago';
import { usarContrasenasDelPago, type PuntoDeInicio } from './usar-contrasenas-del-pago';
import { notaSigueEnLista } from './filtro-de-notas';
import { formaPropuesta } from './forma-propuesta';
import { usarCatalogosDelPago } from './usar-catalogos-del-pago';
import { usarChequesDeApertura } from './usar-cheques-de-apertura';
import { usarCargosParaPagar, usarProveedoresPorPagar } from './usar-datos-del-pago';
import { notasDeLaMoneda, usarMonedaDelPago } from './usar-moneda-del-pago';
import { usarRegistroDePago } from './usar-registro-de-pago';
import { usarVistaDelPago } from './usar-vista-del-pago';

export type { PuntoDeInicio };

/** Que la forma elegida sea una que el usuario puede usar; si no, la primera de sus pestañas. */
function mantenerUnaFormaValida(edicion: EdicionDePago, formas: () => EdicionDePago['forma'][]): void {
  watch(
    formas,
    (disponibles) => {
      if (disponibles.length > 0 && !disponibles.includes(edicion.forma)) edicion.forma = disponibles[0]!;
    },
    { immediate: true },
  );
}

const opcionesDelMedio = (forma: EdicionDePago['forma'], medios: MediosDePago | null) =>
  forma === 'cheque'
    ? opcionesDeChequeras(medios)
    : forma === 'tarjeta'
      ? opcionesDeTarjetas(medios)
      : opcionesDeCuentas(medios);

/** Al cambiar de forma el medio de la anterior ya no sirve (chequera ≠ cuenta); si solo hay uno disponible, se deja elegido. */
function usarMedioPorOmision(edicion: EdicionDePago, medios: Ref<MediosDePago | null>): void {
  watch(
    () => [edicion.forma, medios.value] as const,
    ([forma, disponibles], anterior) => {
      if (anterior && anterior[0] !== forma) edicion.medio = '';
      const opciones = opcionesDelMedio(forma, disponibles);
      const libres = opciones.filter(({ deshabilitada }) => !deshabilitada);
      if (!edicion.medio && libres.length === 1) edicion.medio = libres[0]!.valor;
    },
    { immediate: true },
  );
}

/** Solo la primera vez que llegan las chequeras: después manda lo que el usuario haya escogido. */
function proponerForma(
  edicion: EdicionDePago,
  medios: Ref<MediosDePago | null>,
  formas: () => EdicionDePago['forma'][],
) {
  const soltar = watch(medios, (cargados) => {
    if (!cargados) return;
    edicion.forma = formaPropuesta(edicion.forma, cargados, formas());
    soltar();
  });
}

/** Las pestañas que el usuario puede usar según sus permisos y si puede saldar diferencias de centavos. */
function usarFormasDelPago(edicion: EdicionDePago, cargos: Cargos, medios: Ref<MediosDePago | null>) {
  const sesion = usarSesion();
  const formas = computed(() => formasDisponibles(sesion.puede, cargos.datos.value?.cargos ?? null));
  mantenerUnaFormaValida(edicion, () => formas.value);
  proponerForma(edicion, medios, () => formas.value);
  // Sin ningún permiso de pago no hay pestañas, sin importar el proveedor.
  const sinPermisosDePago = computed(() => formasDisponibles(sesion.puede, null).length === 0);
  return { formas, sinPermisosDePago, puedeSaldar: computed(() => sesion.puede('cuentas-por-pagar.ajustes.crear')) };
}

/** Las cuentas y notas de Bancos, solo si el usuario puede usarlas; si el filtro saca a la nota elegida, se suelta. */
function usarCatalogosDelUsuario(edicion: EdicionDePago) {
  const sesion = usarSesion();
  const catalogos = usarCatalogosDelPago(
    {
      puedeEmitir: () => sesion.puede('cuentas-por-pagar.pagos.emitir'),
      puedeLigar: () => sesion.puede('cuentas-por-pagar.pagos.ligar-notas-de-debito'),
      puedeConTarjeta: () => sesion.puede('cuentas-por-pagar.pagos.pagar-con-tarjeta'),
    },
    fechaDeHoy,
  );
  watch(catalogos.notas, (notas) => {
    if (!notaSigueEnLista(edicion.movimientoId, notas)) edicion.movimientoId = '';
  });
  return catalogos;
}

type Catalogos = ReturnType<typeof usarCatalogosDelUsuario>;
type Cargos = ReturnType<typeof usarCargosParaPagar>;

/** Después de registrar, otro pago al mismo proveedor con los saldos, las notas y los cheques ya al día. */
function usarPagarOtro(resultado: Ref<unknown>, recargas: Array<() => Promise<unknown>>) {
  return async (): Promise<void> => {
    resultado.value = null;
    await Promise.all(recargas.map((recargar) => recargar()));
  };
}

/** Los cheques de apertura que se ofrecen y el registro del pago, que valida con lo elegido (notas y cheques). */
function usarRegistroConLoElegido(
  edicion: EdicionDePago,
  { catalogos, cargos }: { catalogos: Catalogos; cargos: Cargos },
  moneda: ReturnType<typeof usarMonedaDelPago>,
) {
  const aperturas = usarChequesDeApertura(edicion, usarSesion().puede);
  const elegibles = { notas: catalogos.notas, cheques: aperturas.cheques };
  return {
    aperturas,
    elegibles,
    registro: usarRegistroDePago(edicion, cargos.datos, {
      ...elegibles,
      moneda: { caso: moneda.casoDeMoneda, codigo: moneda.monedaDeLosCargos, equivalente: moneda.equivalente },
    }),
  };
}

/**
 * La pantalla «Nuevo pago» (M2): se paga a un proveedor, con los cargos autorizados de una o varias de sus contraseñas;
 * se escoge la forma, el medio, la fecha y cuánto a cada documento. Todo lo que se decide sale del servidor.
 */
export function usarNuevoPago(inicio: PuntoDeInicio) {
  const edicion = reactive(edicionDePagoVacia(fechaDeHoy()));
  const proveedores = usarProveedoresPorPagar(() => edicion.proveedorId);
  const catalogos = usarCatalogosDelUsuario(edicion);
  const cargos = usarCargosParaPagar();
  usarMedioPorOmision(edicion, catalogos.medios);
  const moneda = usarMonedaDelPago(edicion, cargos.datos, catalogos.medios);
  const { aperturas, elegibles, registro } = usarRegistroConLoElegido(edicion, { catalogos, cargos }, moneda);
  const contrasenas = usarContrasenasDelPago(edicion, cargos, inicio);
  const recargas = [() => contrasenas.elegirProveedor(edicion.proveedorId), catalogos.recargarCatalogos];

  return {
    edicion,
    ...proveedores,
    ...usarFormasDelPago(edicion, cargos, catalogos.medios),
    datos: cargos.datos,
    ...catalogos,
    moneda,
    notasDeLaMoneda: computed(() => notasDeLaMoneda(catalogos.notas.value, moneda.monedaDeLosCargos.value)),
    ...aperturas,
    ...usarVistaDelPago(edicion, cargos.datos, { ...elegibles, tipoAcordado: moneda.tipoAcordado }),
    ...registro,
    ...contrasenas,
    pagarOtro: usarPagarOtro(registro.resultado, [...recargas, aperturas.recargarCheques]),
  };
}
