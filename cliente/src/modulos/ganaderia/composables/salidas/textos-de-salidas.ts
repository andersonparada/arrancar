import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { CausaDeBaja, SoporteDeBaja, TipoDeBaja } from '../../servicios/bajas.api';
import type { ClaseDeDocumento } from '../../servicios/documentos-de-respaldo.api';
import type { ModuloDeDocumentoDeVenta } from '../../servicios/ventas.api';

export const NOMBRES_DE_TIPO_DE_BAJA: Record<TipoDeBaja, string> = {
  venta: 'Venta',
  muerte: 'Muerte',
  robo: 'Robo',
  extravio: 'Extravío',
  consumo_interno: 'Consumo interno',
  donacion: 'Donación',
  devolucion_al_propietario: 'Devolución al propietario',
};

/** Las opciones del filtro «Cómo salió» de la lista de bajas, por nombre. */
export const OPCIONES_DE_TIPO_DE_BAJA: { valor: TipoDeBaja | null; texto: string }[] = [
  { valor: null, texto: 'Todas' },
  ...(Object.entries(NOMBRES_DE_TIPO_DE_BAJA) as [TipoDeBaja, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];

/** Los tipos de baja que se registran en el formulario de Bajas: la venta tiene su propia pantalla. */
export const TIPOS_DE_BAJA_SIN_VENTA = [
  'consumo_interno',
  'devolucion_al_propietario',
  'donacion',
  'extravio',
  'muerte',
  'robo',
] as const;

export const NOMBRES_DE_CAUSA: Record<CausaDeBaja, string> = {
  enfermedad: 'Enfermedad',
  accidente: 'Accidente',
  parto: 'Complicación del parto',
  depredador: 'Ataque de un depredador',
  rayo: 'Rayo',
  intoxicacion: 'Intoxicación',
  sacrificio_sanitario: 'Sacrificio sanitario (ordenado por la autoridad)',
  eutanasia: 'Eutanasia',
  desconocida: 'Desconocida',
  otra: 'Otra (explíquela abajo)',
};

export const NOMBRES_DE_CLASE_DE_DOCUMENTO: Record<ClaseDeDocumento, string> = {
  guia_de_movilizacion: 'Guía de movilización',
  acta_notarial: 'Acta notarial',
  acta_administrativa: 'Acta administrativa',
  informe_veterinario: 'Informe veterinario',
  certificacion_de_denuncia: 'Certificación de la denuncia',
  orden_o_acta_del_maga: 'Orden o acta del MAGA',
  carta_de_venta: 'Carta de venta',
  certificado: 'Certificado',
  otro: 'Otro papel',
};

export const NOMBRES_DE_SOPORTE: Record<SoporteDeBaja, string> = {
  suficiente: 'Con soporte',
  debil: 'Soporte débil',
  sin_soporte: 'Sin soporte',
  no_aplica: 'No lo necesita',
};

export const NOMBRES_DE_MODULO_DE_VENTA: Record<ModuloDeDocumentoDeVenta, string> = {
  'libro-de-ventas': 'Factura del Libro de ventas (por su autorización FEL)',
  'cuentas-por-cobrar': 'Venta de Ventas y cobros (por su número)',
};

/** Qué conviene anotar y guardar según cómo salió el animal (el servidor avisa de lo fiscal al guardar). */
export const AYUDA_POR_TIPO_DE_BAJA: Record<Exclude<TipoDeBaja, 'venta'>, string> = {
  muerte:
    'Elija la causa. Después de guardar, agregue el acta notarial o el informe del veterinario: sin ese papel la pérdida puede no ser deducible.',
  robo: 'Cuente qué pasó. Después de guardar, agregue la certificación de la denuncia ante la policía.',
  extravio: 'Cuente qué pasó. Después de guardar, agregue el acta notarial de lo ocurrido.',
  consumo_interno: 'Animal que usa el dueño, un socio o un empleado.',
  donacion: 'Escriba a quién se dona el animal.',
  devolucion_al_propietario: 'Para ganado de un tercero que se devuelve a su dueño; no es una venta.',
};

/** Cómo se lee el número de una compra o una venta: «12/2026». */
export const numeroDeSalida = (numero: number, anio: number): string => numeroConAnio(numero, anio, '/');

/** Qué pasa al anular, según si el documento fue de animales con arete o de cabezas de lotes. */
export const consecuenciaDeAnularCompra = (porLotes: boolean): string =>
  porLotes
    ? 'Las cabezas de esta compra salen de sus lotes y las facturas ligadas quedan libres. Solo se puede si todavía quedan en los lotes: si no, anule antes las muertes, ventas o pasos que las usaron.'
    : 'Los animales que entraron por esta compra se eliminan del hato (con sus pesajes) y las facturas ligadas quedan libres. Solo se puede si los animales no tienen otros eventos ni bajas.';

export const consecuenciaDeAnularVenta = (porLotes: boolean): string =>
  `${porLotes ? 'Las cabezas vendidas vuelven a sus lotes' : 'Los animales vendidos vuelven al hato'}. Si tiene un documento ligado, pulse antes «Desligar»: ligada no se puede anular. El documento no se anula con la venta: anúlelo aparte en su módulo.`;

export const consecuenciaDeAnularBaja = (porLotes: boolean): string =>
  porLotes
    ? 'Las cabezas vuelven a su lote.'
    : 'El animal vuelve al hato y se reabren su ubicación, su lote y su lactancia.';

/** Con la contabilidad encendida: anotar la venta en el hato no es registrar su ingreso. */
export function ayudaContableDeLaVenta(conVentas: boolean): string {
  const donde = conVentas ? 'la factura o la venta en Ventas y cobros' : 'la factura';
  return `Anotarla aquí tampoco registra el ingreso ni el cobro: eso lo hace ${donde}. Si ya la hizo, líguela; no la haga otra vez.`;
}

/** El aviso tras anular una compra o una venta: habla de cabezas o de animales, según lo que fue. */
export const avisoDeAnulada = (titulo: string, de: 'compra' | 'venta', porLotes: boolean): string => {
  const paso = {
    compra: porLotes ? 'sus cabezas salieron de los lotes' : 'sus animales se eliminaron del hato',
    venta: porLotes ? 'las cabezas volvieron a sus lotes' : 'los animales volvieron al hato',
  }[de];
  return `${titulo} anulada: ${paso}.`;
};
